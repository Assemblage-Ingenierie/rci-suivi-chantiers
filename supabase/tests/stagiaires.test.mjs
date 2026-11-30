// Tests des stagiaires UG (migrations 20261203100000 et 20261203100100) :
// sites affectés seulement, fiche UG seulement (lecture et saisie), modification
// de leurs propres fiches, affectation par l'admin, inscription.
// Usage : npm run test:db
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { creerBaseSimulee } from "./supabase-simule.mjs";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const lire = (p) => readFileSync(path.join(repo, p), "utf8");
const db = await creerBaseSimulee();
for (const f of readdirSync(path.join(repo, "supabase/migrations")).sort()) await db.exec(lire(`supabase/migrations/${f}`));
await db.exec(lire("supabase/seed/comptes_test.sql"));
await db.exec(lire("supabase/seed/donnees_fictives.sql"));

const U = {
  admin: "33333333-3333-4333-8333-00000000000a",
  ug: "33333333-3333-4333-8333-00000000000b",
  stagiaire: "33333333-3333-4333-8333-000000000010",
};
async function en(user, sql, params = []) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}
let echecs = 0;
const verifier = (nom, ok, detail = "") => {
  console.log(`${ok ? "OK  " : "ÉCHEC"}  ${nom}${detail ? "  (" + detail + ")" : ""}`);
  if (!ok) echecs++;
};
async function refuse(user, sql, params = []) {
  try {
    const r = await en(user, sql, params);
    return (r.affectedRows ?? 0) === 0;
  } catch {
    return true;
  }
}
const site = async (code) => (await db.query("select id from public.chantierci_sites where code = $1", [code])).rows[0].id;
const L1901 = await site("L19-01");
const L1909 = await site("L19-09");

// --- Périmètre ----------------------------------------------------------------------------
let n = (await en(U.stagiaire, "select count(*)::int n from public.chantierci_sites")).rows[0].n;
verifier("stagiaire : seulement ses 8 sites", n === 8, `${n}`);
const sources = (await en(U.stagiaire, "select distinct source::text s from public.chantierci_visites")).rows.map((r) => r.s);
verifier("stagiaire : ne lit que les fiches UG (pas MOE ni CSTC)", sources.length === 1 && sources[0] === "ug", sources.join(", "));
const horsSites = (await en(U.stagiaire, "select count(*)::int n from public.chantierci_visites where site_id = $1", [L1909])).rows[0].n;
verifier("stagiaire : aucune fiche d'un site non affecté", horsSites === 0);
const vue = (await en(U.stagiaire, "select count(distinct source)::int n from public.chantierci_v_visites")).rows[0].n;
verifier("stagiaire : la vue des formulaires applique les mêmes droits", vue === 1);

// --- Saisie --------------------------------------------------------------------------------
const nouvelle = (user, siteId, source) =>
  en(user, `insert into public.chantierci_visites (site_id, source, statut, postes) values ($1, $2, 'en_cours', '{}') returning id, auteur_id`, [siteId, source]);
const fiche = (await nouvelle(U.stagiaire, L1901, "ug")).rows[0];
verifier("stagiaire : remplit la fiche UG de son site (auteur imposé)", fiche?.auteur_id === U.stagiaire);
verifier("stagiaire : pas de fiche UG sur un site non affecté", await refuse(U.stagiaire,
  `insert into public.chantierci_visites (site_id, source, statut) values ($1, 'ug', 'en_cours')`, [L1909]));
verifier("stagiaire : pas de rapport MOE", await refuse(U.stagiaire,
  `insert into public.chantierci_visites (site_id, source, statut) values ($1, 'moe', 'en_cours')`, [L1901]));
const maj = await en(U.stagiaire, "update public.chantierci_visites set commentaire = 'Vu' where id = $1", [fiche.id]);
verifier("stagiaire : modifie sa propre fiche", maj.affectedRows === 1);
const ficheUg = (await nouvelle(U.ug, L1901, "ug")).rows[0];
verifier("stagiaire : ne modifie pas la fiche d'un autre membre de l'UG", await refuse(U.stagiaire,
  "update public.chantierci_visites set commentaire = 'x' where id = $1", [ficheUg.id]));
const vuParUg = (await en(U.ug, "select count(*)::int n from public.chantierci_visites where id = $1", [fiche.id])).rows[0].n;
verifier("l'UG voit les fiches des stagiaires", vuParUg === 1);

// --- Affectations ---------------------------------------------------------------------------
verifier("le stagiaire ne s'affecte pas un site", await refuse(U.stagiaire,
  "insert into public.chantierci_affectations (profile_id, site_id) values ($1, $2)", [U.stagiaire, L1909]));
await en(U.admin, "insert into public.chantierci_affectations (profile_id, site_id) values ($1, $2)", [U.stagiaire, L1909]);
n = (await en(U.stagiaire, "select count(*)::int n from public.chantierci_sites")).rows[0].n;
verifier("l'admin affecte un site de plus", n === 9, `${n}`);
await en(U.admin, "delete from public.chantierci_affectations where profile_id = $1 and site_id = $2", [U.stagiaire, L1909]);
n = (await en(U.stagiaire, "select count(*)::int n from public.chantierci_sites")).rows[0].n;
verifier("l'admin retire un site", n === 8, `${n}`);
verifier("pas d'affectation pour un compte UG (il voit déjà tout)", await refuse(U.admin,
  "insert into public.chantierci_affectations (profile_id, site_id) values ($1, $2)", [U.ug, L1909]));

// --- Compte : validation et inscription -------------------------------------------------------
await en(U.admin, "update public.chantierci_profiles set statut_compte = 'suspendu' where id = $1", [U.stagiaire]);
let statut = (await db.query("select statut_compte::text s from public.chantierci_profiles where id = $1", [U.stagiaire])).rows[0].s;
verifier("l'admin suspend un compte stagiaire", statut === "suspendu");
await en(U.admin, "update public.chantierci_profiles set statut_compte = 'actif' where id = $1", [U.stagiaire]);
statut = (await db.query("select statut_compte::text s from public.chantierci_profiles where id = $1", [U.stagiaire])).rows[0].s;
verifier("l'admin réactive le compte", statut === "actif");

const nouveau = "44444444-4444-4444-8444-000000000001";
await db.query(`insert into auth.users (id, email, aud, role) values ($1, 'nouveau.stagiaire@pateb.test', 'authenticated', 'authenticated')`, [nouveau]);
const inscrit = await en(nouveau,
  `insert into public.chantierci_profiles (id, email, nom_complet, role, statut_compte) values ($1, 'nouveau.stagiaire@pateb.test', 'Nouveau', 'ug_stagiaire', 'en_attente') returning id`, [nouveau]);
verifier("inscription : rôle « stagiaire UG » demandable, compte en attente", inscrit.rows.length === 1);

console.log(echecs ? `\n${echecs} ÉCHEC(S)` : "\nStagiaires UG : tous les tests passent.");
process.exit(echecs ? 1 : 0);
