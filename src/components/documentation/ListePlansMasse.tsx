"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { cheminPlanMasse } from "@/lib/documentation";

export type SitePlan = { code: string; nom: string; localite: string; lot_id: number; titre: string };

const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const PAR_PAGE = 24;

/** Plans de masse des sites visibles par l'utilisateur, avec recherche ; vignette + lien vers le PDF. */
export function ListePlansMasse({ sites }: { sites: SitePlan[] }) {
  const [recherche, setRecherche] = useState("");
  const [affiches, setAffiches] = useState(PAR_PAGE);
  const liste = useMemo(() => {
    const q = sansAccents(recherche.trim());
    return q ? sites.filter((s) => sansAccents(`${s.code} ${s.nom} ${s.localite} lot ${s.lot_id} ${s.titre}`).includes(q)) : sites;
  }, [sites, recherche]);

  return (
    <div className="space-y-3">
      {sites.length > 6 && (
        <label className="relative block max-w-md">
          <span className="sr-only">Rechercher un site</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-texte-3" />
          <input
            value={recherche}
            onChange={(e) => {
              setRecherche(e.target.value);
              setAffiches(PAR_PAGE);
            }}
            placeholder="Nom, code, localité, lot…"
            className="champ py-2 pl-9"
          />
        </label>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {liste.slice(0, affiches).map((s) => (
          <li key={s.code}>
            <a
              href={cheminPlanMasse(s.code, "pdf")}
              target="_blank"
              rel="noreferrer"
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
                  {s.code} · lot {s.lot_id} · {s.localite}
                </span>
                {s.titre && <span className="block truncate text-xs text-texte-3">Plan : {s.titre}</span>}
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-texte-3 group-hover:text-accent" />
            </a>
          </li>
        ))}
      </ul>
      {liste.length === 0 && <p className="text-sm text-texte-2">Aucun site ne correspond à la recherche.</p>}
      {liste.length > affiches && (
        <button type="button" onClick={() => setAffiches((n) => n + PAR_PAGE)} className="bouton-secondaire w-full">
          Afficher {Math.min(PAR_PAGE, liste.length - affiches)} plans de plus ({liste.length - affiches} restants)
        </button>
      )}
    </div>
  );
}
