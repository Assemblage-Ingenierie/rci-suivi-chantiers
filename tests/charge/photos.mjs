// Phase 3 : envois simultanés de visites avec photos, comme le téléphone d'un CSTC.
//
//   node tests/charge/photos.mjs <dossier des images> [1,10,50,100] [photos par visite = 5]
//
// Chaque « envoyeur » crée une visite CSTC de test (datée du 1er janvier 2020 :
// jamais la dernière visite d'un site, donc sans effet sur les tableaux de bord,
// commentaire [TEST-CHARGE]), puis envoie ses photos une par une (fichier dans
// Storage, puis ligne en base), comme l'application. Les identifiants des
// visites créées sont notés pour le nettoyage (nettoyage.mjs), lancé après
// chaque palier.

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { SUPABASE_URL, attendre, supabaseEnForme, enregistrer, entetesApi, mesurer, noterVisiteTest, premierSite, rafraichirSessions, synthese } from "./commun.mjs";
import { nettoyer } from "./nettoyage.mjs";

const [dossierImages, arg1, arg2] = process.argv.slice(2);
if (!dossierImages) throw new Error("Indiquez le dossier des images de test.");
const images = readdirSync(dossierImages).filter((f) => f.endsWith(".jpg")).map((f) => readFileSync(join(dossierImages, f)));
const paliers = (arg1 ?? "1,10,50,100").split(",").map(Number);
const parVisite = Number(arg2 ?? 5);
const BUCKET = "chantierci-photos-visites";

let sessions = await rafraichirSessions(["cstc", "admin"]);
const site = await premierSite(sessions.cstc);
if (!site) throw new Error("Site du CSTC de test introuvable.");
const moOctets = images.reduce((s, b) => s + b.length, 0) / images.length / 1e6;
console.log(`Site ${site.code}, ${images.length} images de test (${moOctets.toFixed(2)} Mo en moyenne), ${parVisite} photos par visite.`);

async function envoyeur(n, mesuresVisites, mesuresPhotos, bilan) {
  const s = sessions.cstc;
  const visiteId = randomUUID();
  const mv = await mesurer(`${SUPABASE_URL}/rest/v1/chantierci_visites`, {
    method: "POST",
    headers: entetesApi(s, { "Content-Type": "application/json", Prefer: "return=minimal" }),
    body: JSON.stringify({
      id: visiteId,
      site_id: site.id,
      source: "cstc",
      date_visite: "2020-01-01",
      statut: "en_cours",
      commentaire: `[TEST-CHARGE] envoyeur ${n}`,
    }),
  });
  mesuresVisites.push(mv);
  if (!mv.ok) return;
  noterVisiteTest(visiteId);
  for (let i = 0; i < parVisite; i++) {
    const photoId = randomUUID();
    const chemin = `${visiteId}/${photoId}.jpg`;
    const debut = performance.now();
    const up = await mesurer(
      `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${chemin}`,
      { method: "POST", headers: entetesApi(s, { "Content-Type": "image/jpeg", "x-upsert": "false" }), body: images[(n + i) % images.length] },
      120000
    );
    if (!up.ok) {
      mesuresPhotos.push({ ...up, etape: "fichier" });
      continue;
    }
    bilan.fichiers++;
    const ligne = await mesurer(`${SUPABASE_URL}/rest/v1/chantierci_photos`, {
      method: "POST",
      headers: entetesApi(s, { "Content-Type": "application/json", Prefer: "return=minimal" }),
      body: JSON.stringify({ id: photoId, visite_id: visiteId, chemin, legende: "[TEST-CHARGE]", prise_le: new Date().toISOString() }),
    });
    if (ligne.ok) bilan.lignes++;
    mesuresPhotos.push({ ok: ligne.ok, statut: ligne.ok ? up.statut : `ligne-${ligne.statut}`, ms: performance.now() - debut, msFichier: up.ms, etape: "photo" });
  }
}

const resultats = [];
for (const n of paliers) {
  if (!(await supabaseEnForme())) {
    console.log("ARRÊT : Supabase ne répond pas normalement, palier non lancé.");
    break;
  }
  sessions = await rafraichirSessions(["cstc", "admin"]);
  const mesuresVisites = [];
  const mesuresPhotos = [];
  const bilan = { fichiers: 0, lignes: 0 };
  const debut = performance.now();
  await Promise.all(Array.from({ length: n }, (_, i) => envoyeur(i, mesuresVisites, mesuresPhotos, bilan)));
  const dureeS = (performance.now() - debut) / 1000;
  const attendues = n * parVisite;
  const res = {
    envoyeursSimultanes: n,
    photosAttendues: attendues,
    fichiersEnvoyes: bilan.fichiers,
    lignesEnregistrees: bilan.lignes,
    orphelins: bilan.fichiers - bilan.lignes,
    dureeTotaleS: +dureeS.toFixed(1),
    debitMoS: +((bilan.fichiers * moOctets) / dureeS).toFixed(2),
    visites: synthese(mesuresVisites),
    photos: synthese(mesuresPhotos),
  };
  resultats.push(res);
  console.log(
    `${String(n).padStart(3)} envoyeurs : ${bilan.lignes}/${attendues} photos enregistrées, orphelins ${res.orphelins}, ` +
      `durée ${res.dureeTotaleS} s, débit ${res.debitMoS} Mo/s, par photo médiane ${res.photos.medianeMs} ms / p95 ${res.photos.p95Ms} ms, ` +
      `statuts ${JSON.stringify(res.photos.statuts)}, visites ${JSON.stringify(res.visites.statuts)}`
  );
  enregistrer("photos", { date: new Date().toISOString(), site: site.code, parVisite, resultats });
  const net = await nettoyer(sessions.admin);
  console.log(`   nettoyage : ${net.fichiers} fichiers et ${net.visites} visites supprimés, restantes ${net.restantes}`);
  if (res.photos.tauxErreur > 10 || res.visites.tauxErreur > 10) {
    console.log("ARRÊT : plus de 10 % d'erreurs.");
    break;
  }
  await attendre(10000);
}
