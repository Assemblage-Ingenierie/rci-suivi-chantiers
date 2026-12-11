// Diagnostic : 400 requêtes simultanées sur chaque maillon séparément, pour
// savoir lequel sature (CDN Vercel, serveur Vercel sans base, API Supabase).
//
//   node tests/charge/diagnostic.mjs [400]

import { APP_URL, SUPABASE_URL, cookieSession, enregistrer, entetesApi, mesurer, rafraichirSessions, synthese } from "./commun.mjs";

const n = Number(process.argv[2] ?? 400);
const { ug } = await rafraichirSessions(["ug"]);
const cibles = {
  "fichier statique (CDN Vercel)": () => mesurer(`${APP_URL}/icon.svg`, {}, 60000),
  "page sans base (/connexion)": () => mesurer(`${APP_URL}/connexion`, {}, 60000),
  "API Supabase, requête légère": () =>
    mesurer(`${SUPABASE_URL}/rest/v1/chantierci_sites?select=id&limit=1`, { headers: entetesApi(ug) }, 60000),
  "API Supabase, page authentifiée": () =>
    mesurer(`${APP_URL}/cstc`, { headers: { cookie: cookieSession(ug) } }, 60000),
};
const res = {};
for (const [nom, f] of Object.entries(cibles)) {
  const debut = performance.now();
  const mesures = await Promise.all(Array.from({ length: n }, f));
  res[nom] = { ...synthese(mesures), dureeS: +((performance.now() - debut) / 1000).toFixed(1) };
  const s = res[nom];
  console.log(`${nom.padEnd(34)} ${n} simultanées : erreurs ${s.tauxErreur} %, médiane ${s.medianeMs} ms, p95 ${s.p95Ms} ms, max ${s.maxMs} ms, tout fini en ${s.dureeS} s ${JSON.stringify(s.statuts)}`);
  await new Promise((r) => setTimeout(r, 5000));
}
enregistrer("diagnostic", { date: new Date().toISOString(), n, res });
