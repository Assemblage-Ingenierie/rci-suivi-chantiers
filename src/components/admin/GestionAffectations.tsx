"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/** Profils dont les sites sont des affectations cochées par l'admin. */
export type TypeAffecte = "ug_stagiaire" | "moe_controleur" | "cstc";
export type CompteAffectable = { id: string; nom: string; connexion: string; statut: string; role: TypeAffecte };
export type SiteAffectable = { id: string; code: string; nom: string; lot_id: number; lot_moe_id: number; localite: string };
export type Affectation = { profile_id: string; site_id: string };

const TYPES: { cle: TypeAffecte; libelle: string; aide: string }[] = [
  { cle: "ug_stagiaire", libelle: "Stagiaires UG", aide: "Ils ne voient que ces sites et n'y remplissent que la fiche UG." },
  { cle: "moe_controleur", libelle: "Contrôleurs MOE", aide: "Ils ne voient que ces sites et y remplissent le rapport MOE." },
  { cle: "cstc", libelle: "CSTC", aide: "Un CSTC suit un seul site : en choisir un autre remplace le précédent." },
];

/**
 * Affectation des sites : choix du profil (stagiaires UG, contrôleurs MOE,
 * CSTC), puis d'un compte, puis cases à cocher par site ou par lot entier.
 * Un site déjà suivi par un autre compte du même profil est signalé.
 */
export function GestionAffectations({
  comptes,
  sites,
  lots,
  affectations,
}: {
  comptes: CompteAffectable[];
  sites: SiteAffectable[];
  lots: { id: number; nom: string }[];
  affectations: Affectation[];
}) {
  const router = useRouter();
  const [type, setType] = useState<TypeAffecte>("ug_stagiaire");
  const duType = useMemo(
    () => comptes.filter((c) => c.role === type).sort((a, b) => (a.nom || a.connexion).localeCompare(b.nom || b.connexion, "fr")),
    [comptes, type]
  );
  const [choisi, setChoisi] = useState<string | null>(duType[0]?.id ?? null);
  const initiaux = useMemo(() => new Set(affectations.filter((a) => a.profile_id === choisi).map((a) => a.site_id)), [affectations, choisi]);
  const [coches, setCoches] = useState<Set<string>>(initiaux);
  const [recherche, setRecherche] = useState("");
  const [lotMoe, setLotMoe] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const unSeul = type === "cstc";

  const nomParId = useMemo(() => new Map(comptes.map((c) => [c.id, c.nom || c.connexion])), [comptes]);
  const roleParId = useMemo(() => new Map(comptes.map((c) => [c.id, c.role])), [comptes]);
  const nbParCompte = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of affectations) m.set(a.profile_id, (m.get(a.profile_id) ?? 0) + 1);
    return m;
  }, [affectations]);
  /** Autres comptes du même profil déjà chargés de chaque site. */
  const autres = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const a of affectations)
      if (a.profile_id !== choisi && roleParId.get(a.profile_id) === type) m.set(a.site_id, [...(m.get(a.site_id) ?? []), nomParId.get(a.profile_id)!]);
    return m;
  }, [affectations, choisi, nomParId, roleParId, type]);

  const choisir = (id: string | null) => {
    setChoisi(id);
    setCoches(new Set(affectations.filter((a) => a.profile_id === id).map((a) => a.site_id)));
    setMessage(null);
  };
  const changerType = (t: TypeAffecte) => {
    setType(t);
    const premier = comptes.filter((c) => c.role === t).sort((a, b) => (a.nom || a.connexion).localeCompare(b.nom || b.connexion, "fr"))[0];
    choisir(premier?.id ?? null);
  };

  const q = recherche.trim().toLowerCase();
  const visibles = sites.filter((s) => (!lotMoe || s.lot_moe_id === Number(lotMoe)) && (!q || `${s.code} ${s.nom} ${s.localite}`.toLowerCase().includes(q)));
  const parLot = new Map<number, SiteAffectable[]>();
  for (const s of visibles) parLot.set(s.lot_id, [...(parLot.get(s.lot_id) ?? []), s]);
  const nomLot = new Map(lots.map((l) => [l.id, l.nom]));

  const basculer = (ids: string[], valeur: boolean) =>
    setCoches((c) => {
      if (unSeul) return valeur ? new Set([ids[0]]) : new Set<string>();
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
    // Retraits d'abord : un CSTC ne peut avoir qu'un site à la fois.
    if (retraits.length) {
      const { error } = await supabase.from("chantierci_affectations").delete().eq("profile_id", choisi).in("site_id", retraits);
      if (error) erreurs.push(error.message);
    }
    if (ajouts.length && !erreurs.length) {
      const { error } = await supabase.from("chantierci_affectations").insert(ajouts.map((site_id) => ({ profile_id: choisi, site_id })));
      if (error) erreurs.push(error.message);
    }
    setEnvoi(false);
    setMessage(erreurs.length ? `Erreur : ${erreurs.join(" ; ")}` : "Affectations enregistrées.");
    router.refresh();
  }

  const infoType = TYPES.find((t) => t.cle === type)!;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {TYPES.map((t) => (
          <button
            key={t.cle}
            type="button"
            onClick={() => changerType(t.cle)}
            className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${type === t.cle ? "bg-accent text-sur-accent ring-accent" : "bg-surface ring-bordure hover:bg-surface-2"}`}
          >
            {t.libelle} <span className="font-normal opacity-70">({comptes.filter((c) => c.role === t.cle).length})</span>
          </button>
        ))}
        <span className="text-sm text-texte-2">{infoType.aide}</span>
      </div>

      {!duType.length ? (
        <p className="carte p-4 text-sm text-texte-2">
          Aucun compte « {infoType.libelle} » pour l&apos;instant.{" "}
          {type === "cstc"
            ? "Créez les comptes CSTC dans l'onglet Comptes."
            : "Chaque utilisateur crée son compte avec « Demander un accès », puis vous le validez dans l'onglet Comptes."}
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[260px,1fr]">
          <ul className="carte max-h-[32rem] divide-y divide-bordure overflow-y-auto">
            {duType.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => choisir(c.id)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm ${choisi === c.id ? "bg-accent-clair font-semibold" : "hover:bg-surface-2"}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{c.nom || c.connexion}</span>
                    {c.nom && <span className="block truncate text-xs font-normal text-texte-3">{c.connexion}</span>}
                    {c.statut !== "actif" && <span className="text-xs text-alerte">compte {c.statut === "en_attente" ? "en attente" : "suspendu"}</span>}
                  </span>
                  <span className={`shrink-0 rounded-full px-2 text-xs tabular-nums ring-1 ${nbParCompte.get(c.id) ? "bg-surface-2 ring-bordure" : "bg-alerte-clair text-alerte ring-alerte/30"}`}>
                    {nbParCompte.get(c.id) ?? 0}
                  </span>
                </button>
              </li>
            ))}
          </ul>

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
                    <legend className="mb-1 flex items-center gap-2 text-sm font-semibold">
                      {!unSeul && (
                        <input
                          type="checkbox"
                          aria-label={`Tout le lot ${lot}`}
                          checked={tous}
                          ref={(el) => {
                            if (el) el.indeterminate = certains && !tous;
                          }}
                          onChange={(e) => basculer(liste.map((s) => s.id), e.target.checked)}
                        />
                      )}
                      Lot {lot} · {nomLot.get(lot)} <span className="font-normal text-texte-3">({liste.length})</span>
                    </legend>
                    <div className="grid gap-x-4 pl-6 sm:grid-cols-2">
                      {liste.map((s) => (
                        <label key={s.id} className="flex items-start gap-2 py-0.5 text-sm">
                          <input
                            type={unSeul ? "radio" : "checkbox"}
                            name={unSeul ? "site-cstc" : undefined}
                            className="mt-0.5"
                            checked={coches.has(s.id)}
                            onChange={(e) => basculer([s.id], e.target.checked)}
                          />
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
              {unSeul && coches.size > 0 && (
                <button type="button" onClick={() => setCoches(new Set())} className="text-sm text-accent hover:underline">
                  Retirer le site
                </button>
              )}
              <span className="text-sm text-texte-2">
                {ajouts.length || retraits.length
                  ? `${ajouts.length} ajout${ajouts.length > 1 ? "s" : ""}, ${retraits.length} retrait${retraits.length > 1 ? "s" : ""} à enregistrer`
                  : "Aucune modification"}
              </span>
              {message && <span className={`text-sm font-semibold ${message.startsWith("Erreur") ? "text-danger" : "text-succes"}`}>{message}</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
