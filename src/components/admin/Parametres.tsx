"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calculator, Loader2, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { viderCache } from "@/lib/vider-cache";

type Lot = { id: number; nom: string; entreprise_id: number | null; poids: number };
type Entreprise = { id: number; nom: string };
type Poste = { ouvrage: string; code: string; libelle: string; poids: number; poids_sans_electricite: number | null; corps_etat: string | null; ordre: number };
type Parametre = { cle: string; valeur: number; libelle: string };

const OUVRAGES: { cle: string; libelle: string }[] = [
  { cle: "classe", libelle: "Salle de classe" },
  { cle: "latrines_a_eau", libelle: "Latrines à eau (3 cabines)" },
  { cle: "latrines_seches", libelle: "Latrines sèches (3 cabines)" },
];
const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(Math.round(n));
const nombre = (v: string) => Number(v.replace(/\s/g, "").replace(",", "."));

function useEnregistrement() {
  const router = useRouter();
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const executer = async (action: () => Promise<string | null>, succes: string) => {
    setEnvoi(true);
    setMessage(null);
    const erreur = await action();
    setEnvoi(false);
    setMessage(erreur ? `Erreur : ${erreur}` : succes);
    if (!erreur) {
      await viderCache("referentiel", "chantiers");
      router.refresh();
    }
  };
  return { envoi, message, executer };
}

function Pied({ envoi, message, onClick, libelle = "Enregistrer", desactive }: { envoi: boolean; message: string | null; onClick: () => void; libelle?: string; desactive?: boolean }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button type="button" onClick={onClick} disabled={envoi || desactive} className="bouton-principal inline-flex items-center gap-1.5 py-1.5">
        {envoi && <Loader2 className="h-4 w-4 animate-spin" />} {libelle}
      </button>
      {message && <span className={`text-sm font-semibold ${message.startsWith("Erreur") ? "text-danger" : "text-succes"}`}>{message}</span>}
    </div>
  );
}

/** Paramètres (admin) : entreprises et lots, montants des postes du DQE, paramètres de calcul. */
export function Parametres({
  lots,
  entreprises,
  postes,
  corps,
  parametres,
}: {
  lots: Lot[];
  entreprises: Entreprise[];
  postes: Poste[];
  corps: { code: string; libelle: string }[];
  parametres: Parametre[];
}) {
  return (
    <div className="space-y-6">
      <EntreprisesEtLots lots={lots} entreprises={entreprises} />
      <MontantsPostes postes={postes} corps={corps} />
      <ParametresCalcul parametres={parametres} />
    </div>
  );
}

function EntreprisesEtLots({ lots, entreprises }: { lots: Lot[]; entreprises: Entreprise[] }) {
  const [noms, setNoms] = useState(() => Object.fromEntries(entreprises.map((e) => [e.id, e.nom])));
  const [nouvelle, setNouvelle] = useState("");
  const [lignes, setLignes] = useState(() => Object.fromEntries(lots.map((l) => [l.id, { entreprise: l.entreprise_id ? String(l.entreprise_id) : "", poids: String(l.poids) }])));
  const ent = useEnregistrement();
  const lt = useEnregistrement();
  const recalcul = useEnregistrement();
  const lotsParEntreprise = (id: number) => lots.filter((l) => Number(lignes[l.id]?.entreprise) === id).map((l) => l.id);

  const nomsModifies = entreprises.filter((e) => noms[e.id]?.trim() && noms[e.id].trim() !== e.nom);
  const lotsModifies = lots.filter((l) => {
    const v = lignes[l.id];
    return (v.entreprise || "") !== (l.entreprise_id ? String(l.entreprise_id) : "") || nombre(v.poids) !== Number(l.poids);
  });

  return (
    <section className="carte p-4">
      <h3 className="font-bold">Entreprises et lots de travaux</h3>
      <p className="mb-3 text-sm text-texte-2">
        Une entreprise peut être titulaire de plusieurs lots. Le poids d&apos;un lot pèse dans l&apos;avancement global ; par
        défaut, c&apos;est le montant DQE de ses sites.
      </p>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr),minmax(0,1.6fr)]">
        <div>
          <p className="etiquette">Entreprises</p>
          <ul className="max-h-96 space-y-1.5 overflow-y-auto pr-1">
            {entreprises.map((e) => (
              <li key={e.id} className="flex items-center gap-2">
                <input value={noms[e.id] ?? ""} onChange={(ev) => setNoms((n) => ({ ...n, [e.id]: ev.target.value }))} className="champ py-1.5" />
                <span className="w-16 shrink-0 text-right text-xs text-texte-3" title="Lots de cette entreprise">
                  {lotsParEntreprise(e.id).length ? `lot${lotsParEntreprise(e.id).length > 1 ? "s" : ""} ${lotsParEntreprise(e.id).join(", ")}` : "aucun lot"}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <input value={nouvelle} onChange={(e) => setNouvelle(e.target.value)} placeholder="Nom d'une nouvelle entreprise" className="champ py-1.5" />
            <button
              type="button"
              disabled={!nouvelle.trim() || ent.envoi}
              onClick={() =>
                ent.executer(async () => {
                  const { error } = await createClient().from("chantierci_entreprises").insert({ nom: nouvelle.trim() });
                  if (!error) setNouvelle("");
                  return error?.message ?? null;
                }, "Entreprise ajoutée.")
              }
              className="bouton-secondaire inline-flex shrink-0 items-center gap-1 py-1.5"
            >
              <Plus className="h-4 w-4" /> Ajouter
            </button>
          </div>
          <Pied
            envoi={ent.envoi}
            message={ent.message}
            desactive={!nomsModifies.length}
            libelle={`Enregistrer les noms${nomsModifies.length ? ` (${nomsModifies.length})` : ""}`}
            onClick={() =>
              ent.executer(async () => {
                const supabase = createClient();
                for (const e of nomsModifies) {
                  const { error } = await supabase.from("chantierci_entreprises").update({ nom: noms[e.id].trim() }).eq("id", e.id);
                  if (error) return error.message;
                }
                return null;
              }, "Noms enregistrés.")
            }
          />
        </div>

        <div>
          <p className="etiquette">Lots</p>
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface text-left text-xs text-texte-2">
                <tr>
                  <th className="py-1">Lot</th>
                  <th className="py-1">Entreprise</th>
                  <th className="py-1 text-right">Poids (FCFA)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-bordure">
                {lots.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap py-1 pr-2">
                      <span className="tabular-nums text-texte-3">{l.id}</span> {l.nom}
                    </td>
                    <td className="py-1 pr-2">
                      <select
                        value={lignes[l.id].entreprise}
                        onChange={(e) => setLignes((x) => ({ ...x, [l.id]: { ...x[l.id], entreprise: e.target.value } }))}
                        className="champ py-1"
                      >
                        <option value="">—</option>
                        {entreprises.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.nom}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1">
                      <input
                        value={lignes[l.id].poids}
                        onChange={(e) => setLignes((x) => ({ ...x, [l.id]: { ...x[l.id], poids: e.target.value } }))}
                        inputMode="numeric"
                        className="champ py-1 text-right tabular-nums"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Pied
              envoi={lt.envoi}
              message={lt.message}
              desactive={!lotsModifies.length}
              libelle={`Enregistrer les lots${lotsModifies.length ? ` (${lotsModifies.length})` : ""}`}
              onClick={() =>
                lt.executer(async () => {
                  const supabase = createClient();
                  for (const l of lotsModifies) {
                    const v = lignes[l.id];
                    if (Number.isNaN(nombre(v.poids)) || nombre(v.poids) < 0) return `poids invalide pour le lot ${l.id}`;
                    const { error } = await supabase
                      .from("chantierci_lots")
                      .update({ entreprise_id: v.entreprise ? Number(v.entreprise) : null, poids: nombre(v.poids) })
                      .eq("id", l.id);
                    if (error) return error.message;
                  }
                  return null;
                }, "Lots enregistrés.")
              }
            />
            <button
              type="button"
              disabled={recalcul.envoi}
              onClick={() =>
                recalcul.executer(async () => (await createClient().rpc("chantierci_admin_recalculer_poids_lots")).error?.message ?? null, "Poids recalculés d'après le DQE (rechargez pour les voir).")
              }
              className="bouton-secondaire mt-3 inline-flex items-center gap-1.5 py-1.5"
            >
              <Calculator className="h-4 w-4" /> Recalculer les poids d&apos;après le DQE
            </button>
            {recalcul.message && <span className="mt-3 text-sm font-semibold text-succes">{recalcul.message}</span>}
          </div>
        </div>
      </div>
    </section>
  );
}

function MontantsPostes({ postes, corps }: { postes: Poste[]; corps: { code: string; libelle: string }[] }) {
  const cle = (p: Poste) => `${p.ouvrage}/${p.code}`;
  const [valeurs, setValeurs] = useState(() =>
    Object.fromEntries(postes.map((p) => [cle(p), { poids: String(p.poids), sans: p.poids_sans_electricite === null ? "" : String(p.poids_sans_electricite) }]))
  );
  const { envoi, message, executer } = useEnregistrement();
  const libelleCorps = new Map(corps.map((c) => [c.code, c.libelle]));
  const modifies = postes.filter((p) => {
    const v = valeurs[cle(p)];
    return nombre(v.poids) !== Number(p.poids) || (v.sans === "" ? null : nombre(v.sans)) !== (p.poids_sans_electricite === null ? null : Number(p.poids_sans_electricite));
  });

  return (
    <section className="carte p-4">
      <h3 className="font-bold">Montants des postes (DQE, FCFA HT)</h3>
      <p className="mb-3 text-sm text-texte-2">
        Ils pondèrent l&apos;avancement de chaque site (classe et latrines réunies). Après modification, l&apos;avancement de
        tous les formulaires est recalculé automatiquement.
      </p>
      <div className="grid gap-4 xl:grid-cols-3">
        {OUVRAGES.map((o) => {
          const du = postes.filter((p) => p.ouvrage === o.cle).sort((a, b) => a.ordre - b.ordre);
          const total = du.reduce((a, p) => a + (nombre(valeurs[cle(p)].poids) || 0), 0);
          return (
            <div key={o.cle}>
              <p className="etiquette">{o.libelle}</p>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-bordure">
                  {du.map((p) => (
                    <tr key={p.code}>
                      <td className="py-1 pr-2">
                        {p.libelle}
                        <span className="block text-[11px] text-texte-3">{libelleCorps.get(p.corps_etat ?? "") ?? ""}</span>
                        {p.code === "electricite" && o.cle === "classe" && (
                          <label className="mt-1 flex items-center gap-1 text-[11px] text-texte-2">
                            sans électricité :
                            <input
                              value={valeurs[cle(p)].sans}
                              onChange={(e) => setValeurs((x) => ({ ...x, [cle(p)]: { ...x[cle(p)], sans: e.target.value } }))}
                              className="champ w-24 px-1.5 py-0.5 text-right text-xs tabular-nums"
                            />
                          </label>
                        )}
                      </td>
                      <td className="w-32 py-1">
                        <input
                          value={valeurs[cle(p)].poids}
                          onChange={(e) => setValeurs((x) => ({ ...x, [cle(p)]: { ...x[cle(p)], poids: e.target.value } }))}
                          inputMode="numeric"
                          className="champ px-2 py-1 text-right tabular-nums"
                        />
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td className="py-1 font-semibold">Total</td>
                    <td className="py-1 pr-2 text-right font-semibold tabular-nums">{fcfa(total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
      <Pied
        envoi={envoi}
        message={message}
        desactive={!modifies.length}
        libelle={`Enregistrer les montants${modifies.length ? ` (${modifies.length})` : ""}`}
        onClick={() =>
          executer(async () => {
            const supabase = createClient();
            for (const p of modifies) {
              const v = valeurs[cle(p)];
              const poids = nombre(v.poids);
              const sans = v.sans.trim() === "" ? null : nombre(v.sans);
              if (Number.isNaN(poids) || poids < 0 || (sans !== null && (Number.isNaN(sans) || sans < 0))) return `montant invalide : ${p.libelle}`;
              const { error } = await supabase
                .from("chantierci_postes")
                .update({ poids, poids_sans_electricite: sans })
                .eq("ouvrage", p.ouvrage)
                .eq("code", p.code);
              if (error) return error.message;
            }
            return null;
          }, "Montants enregistrés ; avancement des formulaires recalculé.")
        }
      />
    </section>
  );
}

function ParametresCalcul({ parametres }: { parametres: Parametre[] }) {
  const [valeurs, setValeurs] = useState(() => Object.fromEntries(parametres.map((p) => [p.cle, String(p.valeur)])));
  const { envoi, message, executer } = useEnregistrement();
  const modifies = parametres.filter((p) => nombre(valeurs[p.cle]) !== Number(p.valeur));
  return (
    <section className="carte p-4">
      <h3 className="font-bold">Paramètres de calcul et des alertes</h3>
      <table className="mt-2 w-full max-w-3xl text-sm">
        <tbody className="divide-y divide-bordure">
          {parametres.map((p) => (
            <tr key={p.cle}>
              <td className="py-1.5 pr-3">{p.libelle || p.cle}</td>
              <td className="w-28 py-1.5">
                <input
                  value={valeurs[p.cle]}
                  onChange={(e) => setValeurs((x) => ({ ...x, [p.cle]: e.target.value }))}
                  inputMode="decimal"
                  className="champ px-2 py-1 text-right tabular-nums"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pied
        envoi={envoi}
        message={message}
        desactive={!modifies.length}
        libelle={`Enregistrer${modifies.length ? ` (${modifies.length})` : ""}`}
        onClick={() =>
          executer(async () => {
            const supabase = createClient();
            for (const p of modifies) {
              const v = nombre(valeurs[p.cle]);
              if (Number.isNaN(v) || v < 0) return `valeur invalide : ${p.libelle}`;
              const { error } = await supabase.from("chantierci_parametres").update({ valeur: v }).eq("cle", p.cle);
              if (error) return error.message;
            }
            return null;
          }, "Paramètres enregistrés.")
        }
      />
    </section>
  );
}
