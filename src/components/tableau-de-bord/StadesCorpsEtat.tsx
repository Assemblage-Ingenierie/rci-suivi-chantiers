"use client";

import { pct } from "@/lib/tableau-de-bord/calculs";

export type LigneStade = {
  code: string;
  libelle: string;
  /** Avancement du corps d'état sur le périmètre (pondéré par les montants), en %. */
  avancement: number;
  termines: number;
  enCours: number;
  pasCommences: number;
};

// Couleurs de la charte : bleu PATEB (réalisé) et sa teinte claire, piste grise des graphiques.
const TERMINE = "bg-graphe-rempli";
const EN_COURS = "bg-graphe-rempli/40";
const PAS_COMMENCE = "bg-graphe-piste";

/**
 * Où en sont les sites, corps d'état par corps d'état : une barre empilée par
 * corps d'état (sites terminés / en cours / pas commencés), avec à droite
 * l'avancement du corps d'état et le nombre de sites terminés.
 */
export function StadesCorpsEtat({ lignes }: { lignes: LigneStade[] }) {
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texte-2">
        <Pastille classe={TERMINE} libelle="Terminé" />
        <Pastille classe={EN_COURS} libelle="En cours" />
        <Pastille classe={PAS_COMMENCE} libelle="Pas commencé" />
        <span className="ml-auto">À droite : avancement · sites terminés</span>
      </div>
      <div className="space-y-1.5">
        {lignes.map((l) => {
          const n = l.termines + l.enCours + l.pasCommences;
          const part = (x: number) => (n ? `${(100 * x) / n}%` : "0%");
          return (
            <div
              key={l.code}
              className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_auto] items-center gap-2 text-sm sm:grid-cols-[9.5rem_minmax(0,1fr)_8.5rem]"
              title={`${l.libelle} : ${pct(l.avancement)} réalisé · ${l.termines} terminés, ${l.enCours} en cours, ${l.pasCommences} pas commencés`}
            >
              <span className="truncate">{l.libelle}</span>
              <span className="flex h-3 gap-[2px] overflow-hidden rounded-sm" role="img" aria-label={`${l.termines} terminés, ${l.enCours} en cours, ${l.pasCommences} pas commencés`}>
                {l.termines > 0 && <span className={`${TERMINE} rounded-l-sm`} style={{ width: part(l.termines) }} />}
                {l.enCours > 0 && <span className={EN_COURS} style={{ width: part(l.enCours) }} />}
                {l.pasCommences > 0 && <span className={`${PAS_COMMENCE} rounded-r-sm`} style={{ width: part(l.pasCommences) }} />}
              </span>
              <span className="text-right text-xs tabular-nums text-texte-2">
                <span className="inline-block min-w-[2.6rem] font-semibold text-texte">{pct(l.avancement)}</span>
                <span className="hidden sm:inline"> · </span>
                <span className="block sm:inline">
                  {l.termines} fini{l.termines > 1 ? "s" : ""} / {n}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Pastille({ classe, libelle }: { classe: string; libelle: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`h-2.5 w-2.5 rounded-sm ${classe}`} />
      {libelle}
    </span>
  );
}
