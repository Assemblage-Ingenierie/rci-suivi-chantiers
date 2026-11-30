// Tests de l'administration (étape 3, migration 20261204100000) : création des
// comptes CSTC par l'admin, code PIN, et écritures réservées à l'admin
// (affectations, sites, lots, entreprises, postes, paramètres).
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
  chef: "33333333-3333-4333-8333-00000000000c",
  ctrl: "33333333-3333-4333-8333-00000000000d",
  cstc: "33333333-3333-4333-8333-00000000000e",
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
    return (r.affectedRows ?? 0) === 0 && !(r.rows?.length && Object.values(r.rows[0])[0]);
  } catch (e) {
    return e.message;
  }
}
const un = async (sql, params) => (await db.query(sql, params)).rows[0];
const site = async (code) => (await un("select id from public.chantierci_sites where code = $1", [code])).id;
const L1902 = await site("L19-02");

// --- Comptes CSTC -----------------------------------------------------------------------------
const creer = "select public.chantierci_admin_creer_cstc($1, $2, $3, $4, $5) id";
const id = (await en(U.admin, creer, ["CSTC-L19-02", "654321", "Comité L19-02", "0700000000", L1902])).rows[0].id;
let p = await un("select role::text, statut_compte::text, identifiant, telephone from public.chantierci_profiles where id = $1", [id]);
verifier("admin crée un compte CSTC actif (identifiant mis en minuscules)", p.role === "cstc" && p.statut_compte === "actif" && p.identifiant === "cstc-l19-02", JSON.stringify(p));
let u = await un("select email, encrypted_password = extensions.crypt('654321', encrypted_password) ok from auth.users where id = $1", [id]);
verifier("compte de connexion : email technique et code PIN", u.email === "cstc-l19-02@cstc.pateb.invalid" && u.ok === true);
const aff = await un("select count(*)::int n from public.chantierci_affectations where profile_id = $1 and site_id = $2", [id, L1902]);
verifier("le site est affecté au nouveau CSTC", aff.n === 1);
const vus = (await en(id, "select count(*)::int n from public.chantierci_sites")).rows[0].n;
verifier("le nouveau CSTC ne voit que son site", vus === 1);

let r = await refuse(U.ug, creer, ["cstc-pirate", "111111", "x", "", null]);
verifier("l'UG ne crée pas de compte CSTC", typeof r === "string" && r.includes("Réservé"), String(r));
r = await refuse(U.admin, creer, ["cstc-l19-02", "111111", "x", "", null]);
verifier("identifiant déjà utilisé refusé", typeof r === "string" && r.includes("déjà utilisé"), String(r));
r = await refuse(U.admin, creer, ["cstc-l19-03", "12ab", "x", "", null]);
verifier("code PIN invalide refusé", typeof r === "string" && r.includes("6 chiffres"), String(r));
r = await refuse(U.admin, creer, ["a b", "123456", "x", "", null]);
verifier("identifiant invalide refusé", typeof r === "string" && r.includes("Identifiant invalide"), String(r));

await en(U.admin, "select public.chantierci_admin_pin_cstc($1, '222333')", [id]);
u = await un("select encrypted_password = extensions.crypt('222333', encrypted_password) ok from auth.users where id = $1", [id]);
verifier("admin change le code PIN d'un CSTC", u.ok === true);
r = await refuse(U.admin, "select public.chantierci_admin_pin_cstc($1, '222333')", [U.ug]);
verifier("pas de code PIN pour un compte qui n'est pas CSTC", typeof r === "string" && r.includes("pas un compte CSTC"), String(r));
r = await refuse(U.ctrl, "select public.chantierci_admin_pin_cstc($1, '999999')", [id]);
verifier("seul l'admin change un code PIN", typeof r === "string" && r.includes("Réservé"), String(r));

// --- Comptes : rôle, lot MOE ----------------------------------------------------------------------
await en(U.admin, "update public.chantierci_profiles set role = 'moe_chef', lot_moe_id = 3 where id = $1", [U.ctrl]);
p = await un("select role::text, lot_moe_id from public.chantierci_profiles where id = $1", [U.ctrl]);
verifier("admin change le rôle et le lot MOE d'un compte", p.role === "moe_chef" && p.lot_moe_id === 3);
const voitLot3 = (await en(U.ctrl, "select count(*)::int n from public.chantierci_sites where lot_moe_id = 3")).rows[0].n;
verifier("le nouveau chef de mission voit les sites de son lot MOE", voitLot3 > 0, `${voitLot3}`);
await en(U.admin, "update public.chantierci_profiles set role = 'moe_controleur', lot_moe_id = 2 where id = $1", [U.ctrl]);
r = await refuse(U.ug, "update public.chantierci_profiles set role = 'admin' where id = $1", [U.ug]);
verifier("un non-admin ne change pas son rôle", r !== false, String(r));

// --- Écritures réservées à l'admin ------------------------------------------------------------------
await en(U.admin, "update public.chantierci_sites set date_debut = '2026-09-15', latitude = 7.9, longitude = -6.6 where id = $1", [L1902]);
const s = await un("select date_debut::text d, latitude from public.chantierci_sites where id = $1", [L1902]);
verifier("admin modifie un site (date de début, position)", s.d === "2026-09-15" && s.latitude === 7.9);
verifier("l'UG ne modifie pas un site", (await refuse(U.ug, "update public.chantierci_sites set date_debut = '2026-01-01' where id = $1", [L1902])) !== false);
const ent = (await en(U.admin, "insert into public.chantierci_entreprises (nom) values ('BTP Ivoire TEST') returning id")).rows[0].id;
await en(U.admin, "update public.chantierci_lots set entreprise_id = $1 where id in (19, 20)", [ent]);
verifier("admin crée une entreprise et lui attribue deux lots",
  (await un("select count(*)::int n from public.chantierci_lots where entreprise_id = $1", [ent])).n === 2);
await en(U.admin, "update public.chantierci_parametres set valeur = 6 where cle = 'delai_travaux_mois'");
verifier("admin règle un paramètre", (await un("select valeur from public.chantierci_parametres where cle = 'delai_travaux_mois'")).valeur == 6);
verifier("l'UG ne règle pas les paramètres", (await refuse(U.ug, "update public.chantierci_parametres set valeur = 1 where cle = 'delai_travaux_mois'")) !== false);
await en(U.admin, "update public.chantierci_postes set poids = 500000 where ouvrage = 'classe' and code = 'terrassements'");
verifier("admin modifie un montant de poste", (await un("select poids from public.chantierci_postes where ouvrage = 'classe' and code = 'terrassements'")).poids == 500000);
const ecarts = await un(`select count(*)::int n from public.chantierci_visites v join public.chantierci_sites s on s.id = v.site_id
  where v.source in ('moe', 'ug') and v.avancement is distinct from chantierci_private.avancement_site(v.postes, s.electricite, s.type_latrines)`);
verifier("montant modifié : avancement des formulaires recalculé", ecarts.n === 0);
const avant = (await un("select poids from public.chantierci_lots where id = 19")).poids;
await en(U.admin, "select public.chantierci_admin_recalculer_poids_lots()");
const apres = (await un("select poids from public.chantierci_lots where id = 19")).poids;
verifier("poids des lots recalculés d'après le DQE", Number(apres) !== Number(avant) && Number(apres) > 0, `${avant} → ${apres}`);
verifier("seul l'admin recalcule les poids", (await refuse(U.ug, "select public.chantierci_admin_recalculer_poids_lots()")) !== false);

console.log(echecs ? `\n${echecs} ÉCHEC(S)` : "\nAdministration : tous les tests passent.");
process.exit(echecs ? 1 : 0);
