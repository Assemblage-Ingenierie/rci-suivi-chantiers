// Phase 2 : rafales de connexions depuis une seule adresse IP.
//
//   node tests/charge/connexions.mjs [10,30,60]
//
// Utilise un compte inexistant et un mot de passe faux : aucune vraie donnée
// d'identification n'est envoyée. Supabase compte chaque tentative dans sa
// limite par adresse IP ; une réponse 400 « identifiants invalides » veut dire
// « tentative acceptée et traitée », une 429 « tentative refusée (limite) ».
// Attention : une fois la limite atteinte, les connexions depuis cette même
// adresse IP (dont la vôtre) sont refusées quelques minutes.

import { CLE_PUBLIQUE, SUPABASE_URL, attendre, enregistrer, mesurer, synthese } from "./commun.mjs";

const rafales = (process.argv[2] ?? "10,30,60").split(",").map(Number);
const resultats = [];

for (const n of rafales) {
  const mesures = await Promise.all(
    Array.from({ length: n }, (_, i) =>
      mesurer(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: { apikey: CLE_PUBLIQUE, "Content-Type": "application/json" },
        body: JSON.stringify({ email: `test-charge-${i}@exemple.invalid`, password: "faux-mot-de-passe" }),
      })
    )
  );
  // 400 = identifiants refusés normalement (la tentative a été traitée).
  const traitees = mesures.filter((m) => m.statut === 400).length;
  const limitees = mesures.filter((m) => m.statut === 429).length;
  const res = { rafale: n, traitees, limitees, ...synthese(mesures.map((m) => ({ ...m, ok: m.statut === 400 }))) };
  resultats.push(res);
  console.log(`rafale de ${String(n).padStart(3)} : ${traitees} traitées, ${limitees} refusées par la limite (429), médiane ${res.medianeMs} ms, ${JSON.stringify(res.statuts)}`);
  enregistrer("connexions", { date: new Date().toISOString(), resultats });
  if (limitees) break; // limite trouvée : inutile d'insister
  await attendre(5000);
}
