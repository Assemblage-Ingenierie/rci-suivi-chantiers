// Phase 4 : suppression des données de test (fichiers photos, photos, visites).
//
//   node tests/charge/nettoyage.mjs          supprime et vérifie qu'il ne reste rien
//
// Avec la session admin : fichiers Storage de chaque visite de test, puis les
// visites (les lignes photos suivent par cascade). Vérifie ensuite qu'aucune
// visite « [TEST-CHARGE] » ne subsiste en base.

import { fileURLToPath } from "node:url";
import { SUPABASE_URL, entetesApi, rafraichirSessions, viderVisitesTest, visitesTest } from "./commun.mjs";

const BUCKET = "chantierci-photos-visites";

async function json(r) {
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

export async function nettoyer(admin) {
  // Visites de test : celles notées par les scripts + celles retrouvées en base.
  const enBase = await json(
    await fetch(`${SUPABASE_URL}/rest/v1/chantierci_visites?select=id&commentaire=like.*TEST-CHARGE*`, { headers: entetesApi(admin) })
  );
  const ids = [...new Set([...visitesTest(), ...enBase.map((v) => v.id)])];
  let fichiers = 0;
  for (const id of ids) {
    const liste = await json(
      await fetch(`${SUPABASE_URL}/storage/v1/object/list/${BUCKET}`, {
        method: "POST",
        headers: entetesApi(admin, { "Content-Type": "application/json" }),
        body: JSON.stringify({ prefix: id, limit: 1000 }),
      })
    );
    const chemins = liste.filter((o) => o.id).map((o) => `${id}/${o.name}`);
    if (chemins.length) {
      await json(
        await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}`, {
          method: "DELETE",
          headers: entetesApi(admin, { "Content-Type": "application/json" }),
          body: JSON.stringify({ prefixes: chemins }),
        })
      );
      fichiers += chemins.length;
    }
  }
  for (let i = 0; i < ids.length; i += 100) {
    const lot = ids.slice(i, i + 100);
    await json(
      await fetch(`${SUPABASE_URL}/rest/v1/chantierci_visites?id=in.(${lot.join(",")})`, {
        method: "DELETE",
        headers: entetesApi(admin, { Prefer: "return=minimal" }),
      })
    );
  }
  viderVisitesTest();
  const restantes = await json(
    await fetch(`${SUPABASE_URL}/rest/v1/chantierci_visites?select=id&commentaire=like.*TEST-CHARGE*`, { headers: entetesApi(admin) })
  );
  return { visites: ids.length, fichiers, restantes: restantes.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { admin } = await rafraichirSessions(["admin"]);
  const res = await nettoyer(admin);
  console.log(`Nettoyage : ${res.fichiers} fichiers et ${res.visites} visites supprimés ; visites de test restantes : ${res.restantes}`);
}
