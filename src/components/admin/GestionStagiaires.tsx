"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export type Stagiaire = { id: string; nom: string; email: string; statut: string };
export type SiteAffectable = { id: string; code: string; nom: string; lot_id: number; lot_moe_id: number; localite: string };
export type Affectation = { profile_id: string; site_id: string };

/**
 * Sites supervisés par chaque stagiaire UG : choix d'un stagiaire, puis cases à
 * cocher par site (ou par lot entier). Un site déjà suivi par un autre
 * stagiaire est signalé, sans être interdit (binômes possibles).
 */
export function GestionStagiaires({
  stagiaires,
  sites,
  lots,
  affectations,
}: {
  stagiaires: Stagiaire[];
  sites: SiteAffectable[];
  lots: { id: number; nom: string }[];
  affectations: Affectation[];
}) {
  const router = useRouter();
  const [choisi, setChoisi] = useState<string | null>(stagiaires[0]?.id ?? null);
  const initiaux = useMemo(
    () => new Set(affectations.filter((a) => a.profile_id === choisi).map((a) => a.site_id)),
    [affectations, choisi]
  );
  const [coches, setCoches] = useState<Set<string>>(initiaux);
  const [recherche, setRecherche] = useState("");
  const [lotMoe, setLotMoe] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const nomParId = useMemo(() => new Map(stagiaires.map((s) => [s.id, s.nom || s.email])), [stagiaires]);
  const nbParStagiaire = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of affectations) m.set(a.profile_id, (m.get(a.profile_id) ?? 0) + 1);
    return m;
  }, [affectations]);
  /** Autres stagiaires déjà chargés de chaque site. */
  const autres = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const a of affectations)
      if (a.profile_id !== choisi && nomParId.has(a.profile_id)) m.set(a.site_id, [...(m.get(a.site_id) ?? []), nomParId.get(a.profile_id)!]);
    return m;
  }, [affectations, choisi, nomParId]);

  const choisir = (id: string) => {
    setChoisi(id);
    setCoches(new Set(affectations.filter((a) => a.profile_id === id).map((a) => a.site_id)));
    setMessage(null);
  };

  const q = recherche.trim().toLowerCase();
  const visibles = sites.filter(
    (s) => (!lotMoe || s.lot_moe_id === Number(lotMoe)) && (!q || `${s.code} ${s.nom} ${s.localite}`.toLowerCase().includes(q))
  );
  const parLot = new Map<number, SiteAffectable[]>();
  for (const s of visibles) parLot.set(s.lot_id, [...(parLot.get(s.lot_id) ?? []), s]);
  const nomLot = new Map(lots.map((l) => [l.id, l.nom]));

  const basculer = (ids: string[], valeur: boolean) =>
    setCoches((c) => {
      const n = new Set(c);
      for (const id of ids) valeur ? n.add(id) : n.delete(id);
      return n;
    });

  const ajouts = [...coches].filter((id) => !initiaux.has(id));
  const retraits = [...initiaux].filter((id) => !coches.has(id));

  async function enregistrer() {
    if (!choisi) return;
    setEnvoi(true);
    setMessage(null);
    const supabase = createClient();
    const erreurs: string[] = [];
    if (ajouts.length) {
      const { error } = await supabase.from("chantierci_affectations").insert(ajouts.map((site_id) => ({ profile_id: choisi, site_id })));
      if (error) erreurs.push(error.message);
    }
    if (retraits.length) {
      const { error } = await supabase.from("chantierci_affectations").delete().eq("profile_id", choisi).in("site_id", retraits);
      if (error) erreurs.push(error.message);
    }
    setEnvoi(false);
    setMessage(erreurs.length ? `Erreur : ${erreurs.join(" ; ")}` : "Affectations enregistrées.");
    router.refresh();
  }

  if (!stagiaires.length)
    return (
      <p className="text-sm text-texte-2">
        Aucun compte « stagiaire UG » pour l&apos;instant. Chaque stagiaire crée son compte avec « Demander un accès » en
        choisissant le profil « UG — Stagiaire (collecte) », puis vous le validez dans la liste des comptes ci-dessus.
      </p>
    );

  return (
    <div className="grid gap-4 lg:grid-cols-[260px,1fr]">
      {/* Liste des stagiaires */}
      <ul className="carte max-h-[32rem] divide-y divide-bordure overflow-y-auto">
        {stagiaires.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => choisir(s.id)}
              className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm ${choisi === s.id ? "bg-accent-clair font-semibold" : "hover:bg-surface-2"}`}
            >
              <span className="min-w-0">
                <span className="block truncate">{s.nom || s.email}</span>
                {s.statut !== "actif" && <span className="text-xs text-alerte">compte {s.statut === "en_attente" ? "en attente" : "suspendu"}</span>}
              </span>
              <span className="shrink-0 rounded-full bg-surface-2 px-2 text-xs tabular-nums ring-1 ring-bordure">{nbParStagiaire.get(s.id) ?? 0}</span>
            </button>
          </li>
        ))}
      </ul>

      {/* Sites du stagiaire choisi */}
      <div className="carte p-3">
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <label className="relative min-w-[12rem] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-texte-3" />
            <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Site, code, localité…" className="champ py-1.5 pl-9" />
          </label>
          <select value={lotMoe} onChange={(e) => setLotMoe(e.target.value)} className="champ w-auto py-1.5">
            <option value="">Tous les lots MOE</option>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                Lot MOE {n}
              </option>
            ))}
          </select>
          <span className="text-sm text-texte-2">
            <strong className="text-texte">{coches.size}</strong> site{coches.size > 1 ? "s" : ""} pour {nomParId.get(choisi ?? "")}
          </span>
        </div>

        <div className="max-h-[26rem] space-y-3 overflow-y-auto pr-1">
          {[...parLot.entries()].map(([lot, liste]) => {
            const tous = liste.every((s) => coches.has(s.id));
            const certains = liste.some((s) => coches.has(s.id));
            return (
              <fieldset key={lot}>
                <label className="mb-1 flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={tous}
                    ref={(el) => {
                      if (el) el.indeterminate = certains && !tous;
                    }}
                    onChange={(e) => basculer(liste.map((s) => s.id), e.target.checked)}
                  />
                  Lot {lot} · {nomLot.get(lot)} <span className="font-normal text-texte-3">({liste.length})</span>
                </label>
                <div className="grid gap-x-4 pl-6 sm:grid-cols-2">
                  {liste.map((s) => (
                    <label key={s.id} className="flex items-start gap-2 py-0.5 text-sm">
                      <input type="checkbox" className="mt-0.5" checked={coches.has(s.id)} onChange={(e) => basculer([s.id], e.target.checked)} />
                      <span>
                        <span className="font-mono text-xs text-texte-3">{s.code}</span> {s.nom}
                        {autres.get(s.id) && <span className="block text-xs text-alerte">déjà suivi par {autres.get(s.id)!.join(", ")}</span>}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-bordure pt-3">
          <button type="button" onClick={enregistrer} disabled={envoi || (!ajouts.length && !retraits.length)} className="bouton-principal inline-flex items-center gap-1.5">
            {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Enregistrer
          </button>
          <span className="text-sm text-texte-2">
            {ajouts.length || retraits.length
              ? `${ajouts.length} ajout${ajouts.length > 1 ? "s" : ""}, ${retraits.length} retrait${retraits.length > 1 ? "s" : ""} à enregistrer`
              : "Aucune modification"}
          </span>
          {message && <span className={`text-sm font-semibold ${message.startsWith("Erreur") ? "text-danger" : "text-succes"}`}>{message}</span>}
        </div>
      </div>
    </div>
  );
}
