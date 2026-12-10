"use client";

import { pct, type SyntheseLot } from "@/lib/tableau-de-bord/calculs";

/**
 * Avancement global de chaque lot de travaux : une colonne par lot (dans
 * l'ordre des numéros), un trait pour l'avancement global du périmètre. Les
 * lots à plus de `retard` points en dessous sont en orange. Un clic sur une
 * colonne choisit le lot (filtre du volet voisin), un second clic le retire.
 */
export function AvancementLots({
  lots,
  global,
  retard,
  lotChoisi,
  choisir,
}: {
  lots: SyntheseLot[];
  global: number | null;
  retard: number;
  lotChoisi: number | null;
  choisir: (id: number | null) => void;
}) {
  const graduations = [100, 75, 50, 25, 0];
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texte-2">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-graphe-rempli" /> Avancement du lot
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-alerte" /> Plus de {retard} pts sous la moyenne
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-0.5 w-3 bg-graphe-repere" /> Avancement global ({pct(global)})
        </span>
      </div>
      <div className="mt-3 flex gap-1.5">
        {/* Axe des pourcentages */}
        <div className="relative h-56 w-10 shrink-0 whitespace-nowrap text-right text-[11px] tabular-nums text-texte-3">
          {graduations.map((g) => (
            <span key={g} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - g}%` }}>
              {g} %
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-56">
            {graduations.map((g) => (
              <span key={g} className="absolute inset-x-0 border-t border-bordure" style={{ top: `${100 - g}%` }} aria-hidden />
            ))}
            <div className="absolute inset-0 flex items-end gap-[2px]">
              {lots.map((l) => {
                const enRetard = global !== null && l.moe < global - retard;
                const choisi = lotChoisi === l.id;
                const estompe = lotChoisi !== null && !choisi;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => choisir(choisi ? null : l.id)}
                    aria-pressed={choisi}
                    aria-label={`Lot ${l.id} – ${l.nom} : ${pct(l.moe, 1)}`}
                    title={`Lot ${l.id} – ${l.nom} : ${pct(l.moe, 1)} · ${l.sites} sites${l.arretes ? ` · ${l.arretes} arrêté(s)` : ""}`}
                    className="group flex h-full min-w-0 flex-1 items-end"
                  >
                    <span
                      className={`block w-full rounded-t-[3px] transition ${enRetard ? "bg-alerte" : "bg-graphe-rempli"} ${
                        estompe ? "opacity-30" : "group-hover:opacity-80"
                      } ${choisi ? "ring-2 ring-accent ring-offset-1" : ""}`}
                      style={{ height: `${Math.max(l.moe, 0.5)}%` }}
                    />
                  </button>
                );
              })}
            </div>
            {global !== null && (
              <span className="pointer-events-none absolute inset-x-0 border-t-2 border-graphe-repere" style={{ top: `${100 - global}%` }} aria-hidden />
            )}
          </div>
          {/* Numéros des lots */}
          <div className="mt-1 flex gap-[2px] text-center text-[11px] tabular-nums text-texte-3">
            {lots.map((l) => (
              <span key={l.id} className={`min-w-0 flex-1 whitespace-nowrap tracking-tighter ${lotChoisi === l.id ? "font-bold text-texte" : ""}`}>
                {l.id}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
