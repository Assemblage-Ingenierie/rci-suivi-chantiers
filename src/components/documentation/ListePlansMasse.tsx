"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { LienPdf } from "./LienPdf";

export type SitePlan = {
  code: string;
  nom: string;
  localite: string;
  departement: string;
  region: string;
  lot_id: number;
  lot_moe_id: number;
  titre: string;
};
export type LotPlan = { id: number; nom: string; entreprise: string };

const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const PAR_PAGE = 24;
const cheminPlanMasse = (code: string, ext: "pdf" | "jpg") => `/documents/plans-masse/${code}.${ext}`;

/**
 * Plans de masse des sites visibles par l'utilisateur, avec les filtres de
 * l'onglet Sites (recherche, lot de travaux, entreprise, lot MOE) ; vignette + lien vers le PDF.
 */
export function ListePlansMasse({ sites, lots }: { sites: SitePlan[]; lots: LotPlan[] }) {
  const [recherche, setRecherche] = useState("");
  const [lot, setLot] = useState("");
  const [entreprise, setEntreprise] = useState("");
  const [lotMoe, setLotMoe] = useState("");
  const [affiches, setAffiches] = useState(PAR_PAGE);

  // Choix limités aux lots des sites visibles (un contrôleur ne voit que les siens).
  const lotsVisibles = useMemo(() => {
    const ids = new Set(sites.map((s) => s.lot_id));
    return lots.filter((l) => ids.has(l.id));
  }, [sites, lots]);
  const entrepriseLot = useMemo(() => new Map(lots.map((l) => [l.id, l.entreprise])), [lots]);
  const entreprises = useMemo(
    () => [...new Set(lotsVisibles.map((l) => l.entreprise).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr", { numeric: true })),
    [lotsVisibles]
  );
  const lotsMoe = useMemo(() => [...new Set(sites.map((s) => s.lot_moe_id))].sort((a, b) => a - b), [sites]);

  const liste = useMemo(() => {
    const q = sansAccents(recherche.trim());
    return sites.filter(
      (s) =>
        (!lot || s.lot_id === Number(lot)) &&
        (!entreprise || entrepriseLot.get(s.lot_id) === entreprise) &&
        (!lotMoe || s.lot_moe_id === Number(lotMoe)) &&
        (!q ||
          sansAccents(`${s.code} ${s.nom} ${s.localite} ${s.departement} ${s.region} ${entrepriseLot.get(s.lot_id) ?? ""} ${s.titre}`).includes(q))
    );
  }, [sites, recherche, lot, entreprise, entrepriseLot, lotMoe]);

  // Tout changement de filtre repart de la première page.
  const filtrer = <T,>(maj: (v: T) => void) => (v: T) => {
    maj(v);
    setAffiches(PAR_PAGE);
  };

  return (
    <div className="space-y-3">
      <div className="carte flex flex-wrap items-end gap-3 p-4">
        <label className="min-w-[14rem] flex-1">
          <span className="etiquette">Recherche</span>
          <span className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-texte-3" />
            <input
              value={recherche}
              onChange={(e) => filtrer(setRecherche)(e.target.value)}
              placeholder="Nom, code, localité, entreprise…"
              className="champ py-2 pl-9"
            />
          </span>
        </label>
        <label className="w-full min-w-0 sm:w-auto sm:max-w-xs">
          <span className="etiquette">Lot de travaux</span>
          <select value={lot} onChange={(e) => filtrer(setLot)(e.target.value)} className="champ py-2">
            <option value="">Tous</option>
            {lotsVisibles.map((l) => (
              <option key={l.id} value={l.id}>
                {l.id} · {l.nom}
              </option>
            ))}
          </select>
        </label>
        <label className="w-full min-w-0 sm:w-auto sm:max-w-xs">
          <span className="etiquette">Entreprise</span>
          <select value={entreprise} onChange={(e) => filtrer(setEntreprise)(e.target.value)} className="champ py-2">
            <option value="">Toutes</option>
            {entreprises.map((nom) => (
              <option key={nom} value={nom}>
                {nom} ({lotsVisibles.filter((l) => l.entreprise === nom).map((l) => l.id).join(", ")})
              </option>
            ))}
          </select>
        </label>
        <label className="w-full min-w-0 sm:w-auto sm:max-w-xs">
          <span className="etiquette">Lot MOE</span>
          <select value={lotMoe} onChange={(e) => filtrer(setLotMoe)(e.target.value)} className="champ py-2">
            <option value="">Tous</option>
            {lotsMoe.map((n) => (
              <option key={n} value={n}>
                MOE {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-sm text-texte-2">
        {liste.length} plan{liste.length > 1 ? "s" : ""} sur {sites.length}
      </p>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {liste.slice(0, affiches).map((s) => (
          <li key={s.code} className="min-w-0">
            <LienPdf
              href={cheminPlanMasse(s.code, "pdf")}
              titre={`Plan de masse · ${s.code} · ${s.nom}`}
              className="carte group flex items-center gap-3 p-2 transition hover:ring-2 hover:ring-accent/30"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cheminPlanMasse(s.code, "jpg")}
                alt=""
                loading="lazy"
                className="h-16 w-20 shrink-0 rounded-champ bg-white object-contain ring-1 ring-bordure"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold group-hover:text-accent">{s.nom}</span>
                <span className="block truncate text-xs text-texte-2">
                  {s.code} · lot {s.lot_id}
                  {entrepriseLot.get(s.lot_id) ? ` · ${entrepriseLot.get(s.lot_id)}` : ""} · MOE {s.lot_moe_id} · {s.localite}
                </span>
                {s.titre && <span className="block truncate text-xs text-texte-3">Plan : {s.titre}</span>}
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-texte-3 group-hover:text-accent" />
            </LienPdf>
          </li>
        ))}
      </ul>
      {liste.length === 0 && <p className="text-sm text-texte-2">Aucun plan de masse pour ces filtres.</p>}
      {liste.length > affiches && (
        <button type="button" onClick={() => setAffiches((n) => n + PAR_PAGE)} className="bouton-secondaire w-full">
          Afficher {Math.min(PAR_PAGE, liste.length - affiches)} plans de plus ({liste.length - affiches} restants)
        </button>
      )}
    </div>
  );
}
