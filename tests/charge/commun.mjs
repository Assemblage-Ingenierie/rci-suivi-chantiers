// Outils communs des tests de charge (Node 18+, sans dépendance).
//
// Sessions : fichier JSON hors du dépôt (variable CHARGE_DOSSIER), une session
// Supabase par profil de test { cstc, moe, ug, admin }. Les jetons sont
// rafraîchis au début de chaque script et réécrits dans le fichier.

import { readFileSync, writeFileSync, mkdirSync, appendFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function lireEnv() {
  const env = {};
  for (const ligne of readFileSync(join(RACINE, ".env.production"), "utf8").split(/\r?\n/)) {
    const m = ligne.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
  return env;
}

const env = lireEnv();
export const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
export const CLE_PUBLIQUE = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const APP_URL = process.env.CHARGE_APP_URL ?? "https://rci-suivi-chantiers.vercel.app";
export const DOSSIER = process.env.CHARGE_DOSSIER;
if (!DOSSIER) throw new Error("Variable CHARGE_DOSSIER manquante (dossier des sessions et résultats).");
mkdirSync(join(DOSSIER, "resultats"), { recursive: true });

const REF = new URL(SUPABASE_URL).hostname.split(".")[0];
const FICHIER_SESSIONS = join(DOSSIER, "sessions.json");
export const FICHIER_VISITES_TEST = join(DOSSIER, "visites-test.txt");

export const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ sessions
export function lireSessions() {
  return JSON.parse(readFileSync(FICHIER_SESSIONS, "utf8"));
}

/** Rafraîchit chaque session (nouveau jeton d'accès valable 1 h) et les réécrit. */
export async function rafraichirSessions(profils) {
  const sessions = lireSessions();
  for (const p of profils) {
    const s = sessions[p];
    if (!s) throw new Error(`Session « ${p} » absente de ${FICHIER_SESSIONS}`);
    const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { apikey: CLE_PUBLIQUE, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: s.refresh_token }),
    });
    if (!r.ok) throw new Error(`Rafraîchissement « ${p} » refusé : ${r.status} ${await r.text()}`);
    sessions[p] = await r.json();
  }
  writeFileSync(FICHIER_SESSIONS, JSON.stringify(sessions, null, 2));
  return sessions;
}

/** En-tête Cookie attendu par @supabase/ssr (valeur base64-, découpée en morceaux de 3180). */
export function cookieSession(session) {
  const valeur = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  const nom = `sb-${REF}-auth-token`;
  if (valeur.length <= 3180) return `${nom}=${valeur}`;
  const morceaux = [];
  for (let i = 0; i * 3180 < valeur.length; i++) morceaux.push(`${nom}.${i}=${valeur.slice(i * 3180, (i + 1) * 3180)}`);
  return morceaux.join("; ");
}

export function entetesApi(session, extra = {}) {
  return { apikey: CLE_PUBLIQUE, Authorization: `Bearer ${session.access_token}`, ...extra };
}

// ------------------------------------------------------------------ mesures
/** Requête chronométrée : { ok, statut, ms, erreur }. Une redirection vers /connexion est une erreur. */
export async function mesurer(url, options = {}, delaiMs = 30000) {
  const debut = performance.now();
  try {
    const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(delaiMs), ...options });
    await r.arrayBuffer();
    const ms = performance.now() - debut;
    const versConnexion = r.status >= 300 && r.status < 400 && (r.headers.get("location") ?? "").includes("/connexion");
    return { ok: r.status < 300 && !versConnexion, statut: versConnexion ? "redir-connexion" : r.status, ms };
  } catch (e) {
    return { ok: false, statut: e.name === "TimeoutError" ? "delai" : "reseau", ms: performance.now() - debut, erreur: String(e.message ?? e) };
  }
}

export function quantile(valeurs, q) {
  if (!valeurs.length) return null;
  const t = [...valeurs].sort((a, b) => a - b);
  return t[Math.min(t.length - 1, Math.floor(q * t.length))];
}

/** Synthèse d'une série de mesures. */
export function synthese(mesures) {
  const ms = mesures.map((m) => m.ms);
  const statuts = {};
  for (const m of mesures) statuts[m.statut] = (statuts[m.statut] ?? 0) + 1;
  const erreurs = mesures.filter((m) => !m.ok).length;
  return {
    requetes: mesures.length,
    erreurs,
    tauxErreur: mesures.length ? +(100 * erreurs / mesures.length).toFixed(2) : 0,
    medianeMs: Math.round(quantile(ms, 0.5) ?? 0),
    p95Ms: Math.round(quantile(ms, 0.95) ?? 0),
    p99Ms: Math.round(quantile(ms, 0.99) ?? 0),
    maxMs: Math.round(Math.max(0, ...ms)),
    statuts,
  };
}

export function enregistrer(nom, donnees) {
  const f = join(DOSSIER, "resultats", `${nom}.json`);
  writeFileSync(f, JSON.stringify(donnees, null, 2));
  return f;
}

export function noterVisiteTest(id) {
  appendFileSync(FICHIER_VISITES_TEST, id + "\n");
}

export function visitesTest() {
  if (!existsSync(FICHIER_VISITES_TEST)) return [];
  return [...new Set(readFileSync(FICHIER_VISITES_TEST, "utf8").split(/\r?\n/).filter(Boolean))];
}

export function viderVisitesTest() {
  writeFileSync(FICHIER_VISITES_TEST, "");
}

/** Premier site accessible à une session (code), via l'API. */
export async function premierSite(session) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/chantierci_affectations?select=site:chantierci_sites(id,code)&profile_id=eq.${session.user.id}&limit=1`, {
    headers: entetesApi(session),
  });
  const [ligne] = await r.json();
  return ligne?.site ?? null;
}

/** Supabase en bonne santé ? (service Auth qui répond en moins de 3 s) */
export async function supabaseEnForme() {
  const r = await mesurer(`${SUPABASE_URL}/auth/v1/health`, { headers: { apikey: CLE_PUBLIQUE } }, 3000);
  return r.ok;
}
