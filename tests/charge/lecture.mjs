// Phase 0 / 1 : consultation de l'application en ligne par N utilisateurs simultanés.
//
//   node tests/charge/lecture.mjs reference          1 utilisateur, 30 pages
//   node tests/charge/lecture.mjs paliers [25,50,100,200,400] [secondes=180]
//   node tests/charge/lecture.mjs pic [400]          tous ouvrent l'application dans les mêmes 10 s
//
// Chaque utilisateur virtuel ouvre une page de son profil, attend 5 à 15 s
// (lecture), puis une autre. Répartition : 85 % CSTC, 10 % MOE, 5 % UG.

import { APP_URL, attendre, cookieSession, enregistrer, mesurer, premierSite, rafraichirSessions, synthese } from "./commun.mjs";

const [mode = "paliers", arg1, arg2] = process.argv.slice(2);

const sessions = await rafraichirSessions(["cstc", "moe", "ug"]);
const siteCstc = await premierSite(sessions.cstc);
const siteMoe = await premierSite(sessions.moe);
if (!siteCstc || !siteMoe) throw new Error("Site du CSTC ou du contrôleur MOE de test introuvable.");

const PROFILS = {
  cstc: { cookie: cookieSession(sessions.cstc), pages: ["/cstc", `/site/${siteCstc.code}`, `/site/${siteCstc.code}/nouveau/cstc`] },
  moe: { cookie: cookieSession(sessions.moe), pages: ["/moe", `/site/${siteMoe.code}`] },
  ug: { cookie: cookieSession(sessions.ug), pages: ["/tableau-de-bord", "/suivi", "/photos"] },
};
const tirerProfil = () => {
  const x = Math.random();
  return x < 0.85 ? "cstc" : x < 0.95 ? "moe" : "ug";
};
const auHasard = (t) => t[Math.floor(Math.random() * t.length)];

async function ouvrir(profil, page, mesures) {
  const m = await mesurer(APP_URL + page, { headers: { cookie: PROFILS[profil].cookie, "user-agent": "pateb-test-charge" } });
  mesures.push({ ...m, profil, page: page.replace(/L\d\d-\d\d/, "{code}") });
}

/** Utilisateur virtuel : pages successives jusqu'à l'échéance. */
async function utilisateur(fin, mesures) {
  const profil = tirerProfil();
  await attendre(Math.random() * 5000); // arrivées étalées sur 5 s
  while (Date.now() < fin) {
    await ouvrir(profil, auHasard(PROFILS[profil].pages), mesures);
    await attendre(5000 + Math.random() * 10000);
  }
}

function parPage(mesures) {
  const groupes = {};
  for (const m of mesures) (groupes[m.page] ??= []).push(m);
  return Object.fromEntries(Object.entries(groupes).map(([p, ms]) => [p, synthese(ms)]));
}

function afficher(titre, s) {
  console.log(
    `${titre.padEnd(22)} ${String(s.requetes).padStart(5)} req  erreurs ${String(s.tauxErreur).padStart(5)} %  ` +
      `médiane ${String(s.medianeMs).padStart(5)} ms  p95 ${String(s.p95Ms).padStart(5)} ms  max ${String(s.maxMs).padStart(6)} ms  ${JSON.stringify(s.statuts)}`
  );
}

if (mode === "reference") {
  const mesures = [];
  for (let i = 0; i < 10; i++) for (const p of ["cstc", "moe", "ug"]) await ouvrir(p, auHasard(PROFILS[p].pages), mesures);
  const res = { mode, date: new Date().toISOString(), global: synthese(mesures), parPage: parPage(mesures) };
  afficher("référence (1 util.)", res.global);
  for (const [p, s] of Object.entries(res.parPage)) afficher("  " + p, s);
  enregistrer("lecture-reference", res);
} else if (mode === "paliers") {
  const paliers = (arg1 ?? "25,50,100,200,400").split(",").map(Number);
  const duree = Number(arg2 ?? 180) * 1000;
  const resultats = [];
  for (const n of paliers) {
    const mesures = [];
    const fin = Date.now() + duree;
    await Promise.all(Array.from({ length: n }, () => utilisateur(fin, mesures)));
    const res = { utilisateurs: n, dureeS: duree / 1000, global: synthese(mesures), parPage: parPage(mesures) };
    resultats.push(res);
    afficher(`${n} utilisateurs`, res.global);
    enregistrer("lecture-paliers", { date: new Date().toISOString(), resultats });
    if (res.global.tauxErreur > 10) {
      console.log("ARRÊT : plus de 10 % d'erreurs.");
      break;
    }
    await attendre(20000); // pause entre paliers
  }
} else if (mode === "pic") {
  const n = Number(arg1 ?? 400);
  const mesures = [];
  const debut = Date.now();
  await Promise.all(
    Array.from({ length: n }, async () => {
      const profil = tirerProfil();
      await attendre(Math.random() * 10000);
      await ouvrir(profil, PROFILS[profil].pages[0], mesures);
      await attendre(2000 + Math.random() * 3000);
      await ouvrir(profil, auHasard(PROFILS[profil].pages), mesures);
    })
  );
  const res = { mode, utilisateurs: n, dureeS: Math.round((Date.now() - debut) / 1000), global: synthese(mesures), parPage: parPage(mesures) };
  afficher(`pic ${n} utilisateurs`, res.global);
  for (const [p, s] of Object.entries(res.parPage)) afficher("  " + p, s);
  enregistrer("lecture-pic", res);
}
