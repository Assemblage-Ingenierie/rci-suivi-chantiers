"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { SegmentCorpsEtat, StadesCorpsEtat as Stades } from "@/lib/formulaires/avancement";
import { StadesCorpsEtat, type LigneStade } from "./StadesCorpsEtat";
import { AvancementLots } from "./AvancementLots";
import {
  avancementGlobal,
  pct,
  syntheseLots,
  TERMINES,
  type SiteTableau,
  type LotRef,
} from "@/lib/tableau-de-bord/calculs";
import { couleurStatut, ORDRE_STATUTS } from "@/lib/tableau-de-bord/couleurs";
import { CourbeEvolution, rythme, type PointEvolution } from "./CourbeEvolution";
import { LigneEffectif } from "./Barres";
import { Remplissage } from "./Remplissage";
import type { SyntheseRemplissage } from "@/lib/suivi/remplissage";

/** Remplissage des formulaires, déjà synthétisé côté serveur pour chaque périmètre (« tous » ou n° de lot MOE). */
export type RemplissageTableau = {
  dateRef: string;
  parPerimetre: Record<string, { syntheses: SyntheseRemplissage[]; nbSuivis: number }>;
};

const CarteSites = dynamic(() => import("./CarteSites"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[340px] items-center justify-center rounded-carte bg-surface-2 text-sm text-texte-2">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Chargement de la carte…
    </div>
  ),
});

export type LotMoeRef = { id: number; nom: string; regions: string[] };

/** Écart (points) sous la moyenne à partir duquel un lot est signalé. */
const RETARD_LOT_POINTS = 10;

function Bloc({ titre, source = true, aide, droite, children }: {
  titre: string;
  source?: boolean;
  aide?: React.ReactNode;
  droite?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="carte flex flex-col p-4">
      <div className="mb-1 flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-base font-bold">
          {titre}
          {source && <span className="ml-2 text-xs font-normal text-texte-3">Source : MOE</span>}
        </h2>
        {droite}
      </div>
      {aide && <p className="mb-3 text-xs text-texte-2">{aide}</p>}
      {children}
    </section>
  );
}

function Indicateur({ titre, valeur, ton, children, href }: {
  titre: string;
  valeur: React.ReactNode;
  ton?: string;
  children?: React.ReactNode;
  href?: string;
}) {
  const corps = (
    <>
      <p className="text-sm text-texte-2">{titre}</p>
      <p className={`pt-1 text-3xl font-bold leading-snug tabular-nums ${ton ?? ""}`}>{valeur}</p>
      <div className="mt-1 text-xs text-texte-2">{children}</div>
    </>
  );
  return href ? (
    <Link href={href} className="carte group block p-4 transition hover:ring-2 hover:ring-accent/40">
      {corps}
    </Link>
  ) : (
    <div className="carte p-4">{corps}</div>
  );
}

export function TableauDeBord({
  sites,
  lots,
  lotsMoe,
  corpsParLot,
  stadesParLot,
  corpsEtat: referentielCorps,
  evolutionInitiale,
  remplissage,
}: {
  sites: SiteTableau[];
  lots: LotRef[];
  lotsMoe: LotMoeRef[];
  /** Avancement par corps d'état de chaque lot (calculé côté serveur). */
  corpsParLot: Record<number, SegmentCorpsEtat[]>;
  /** Sites terminés / en cours / pas commencés par corps d'état, pour chaque lot. */
  stadesParLot: Record<number, Stades>;
  /** Corps d'état dans l'ordre du chantier. */
  corpsEtat: { code: string; libelle: string }[];
  evolutionInitiale: PointEvolution[];
  remplissage: RemplissageTableau | null;
}) {
  const [lotMoe, setLotMoe] = useState<number | null>(null);
  const [evolutions, setEvolutions] = useState<Record<string, PointEvolution[]>>({ tous: evolutionInitiale });

  const cle = lotMoe ? String(lotMoe) : "tous";
  useEffect(() => {
    if (evolutions[cle]) return;
    createClient()
      .rpc("chantierci_evolution_avancement", { p_lot_moe: lotMoe })
      .then(({ data }) => setEvolutions((e) => ({ ...e, [cle]: (data ?? []) as PointEvolution[] })));
  }, [cle, lotMoe, evolutions]);
  const evolution = evolutions[cle];

  const filtres = useMemo(() => (lotMoe ? sites.filter((s) => s.lot_moe_id === lotMoe) : sites), [sites, lotMoe]);
  const synthese = useMemo(() => syntheseLots(filtres, lots), [filtres, lots]);
  const global = useMemo(() => avancementGlobal(synthese), [synthese]);
  // Volet « corps d'état + lots » : son propre filtre (lot MOE, lot de travaux), qui suit le
  // périmètre de la page quand celui-ci change.
  const [moeVolet, setMoeVolet] = useState<number | null>(null);
  const [lotChoisi, setLotChoisi] = useState<number | null>(null);
  useEffect(() => {
    setMoeVolet(lotMoe);
    setLotChoisi(null);
  }, [lotMoe]);
  const sitesVolet = useMemo(() => (moeVolet ? sites.filter((s) => s.lot_moe_id === moeVolet) : sites), [sites, moeVolet]);
  const lotsVolet = useMemo(() => syntheseLots(sitesVolet, lots), [sitesVolet, lots]);
  const globalVolet = useMemo(() => avancementGlobal(lotsVolet), [lotsVolet]);
  // Corps d'état du lot choisi ou de tous les lots du volet : montants, réalisé et stades s'additionnent.
  const lignesStades = useMemo<LigneStade[]>(() => {
    const ids = lotChoisi ? [lotChoisi] : lotsVolet.map((l) => l.id);
    return referentielCorps
      .map((c) => {
        let montant = 0, realise = 0;
        const st: [number, number, number] = [0, 0, 0];
        for (const id of ids) {
          const seg = corpsParLot[id]?.find((x) => x.code === c.code);
          if (seg) { montant += seg.montant; realise += seg.realise; }
          const t = stadesParLot[id]?.[c.code];
          if (t) t.forEach((v, i) => (st[i] += v));
        }
        return { code: c.code, libelle: c.libelle, avancement: montant ? (100 * realise) / montant : 0,
          termines: st[0], enCours: st[1], pasCommences: st[2], montant };
      })
      .filter((l) => l.montant > 0);
  }, [lotChoisi, lotsVolet, referentielCorps, corpsParLot, stadesParLot]);
  const lotVolet = lotsVolet.find((l) => l.id === lotChoisi);

  const remplissagePerimetre = remplissage?.parPerimetre[cle] ?? null;
  // Sites à suivre : au moins une difficulté sérieuse (calculé côté serveur, voir aSuivre()).
  const aSuivre = useMemo(() => filtres.filter((s) => s.a_suivre).length, [filtres]);

  const n = filtres.length;
  const compte = (cle: string) =>
    filtres.filter((s) => (cle === "aucun" ? !s.moe_statut : s.moe_statut === cle)).length;
  const arretes = compte("arrete");
  const termines = filtres.filter((s) => s.moe_statut && TERMINES.includes(s.moe_statut)).length;
  const receptionnes = compte("receptionne");
  const r = evolution ? rythme(evolution) : null;
  const suffixeFiltre = lotMoe ? `&lot_moe=${lotMoe}` : "";

  return (
    <div className="space-y-4">
      {/* Filtre */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-texte-2">Périmètre :</span>
        {[null, ...lotsMoe.map((m) => m.id)].map((id) => {
          const m = lotsMoe.find((x) => x.id === id);
          return (
            <button
              key={id ?? "tous"}
              type="button"
              onClick={() => setLotMoe(id)}
              title={m ? `${m.nom} — ${m.regions.join(", ")}` : "Les 387 sites"}
              className={`rounded-full px-3 py-1 text-sm ring-1 ${
                lotMoe === id ? "bg-accent text-sur-accent ring-accent" : "bg-surface ring-bordure hover:bg-surface-2"
              }`}
            >
              {m ? `Lot MOE ${m.id}` : "Tout le programme"}
            </button>
          );
        })}
        {lotMoe && <span className="text-sm text-texte-2">{lotsMoe.find((m) => m.id === lotMoe)?.regions.join(", ")}</span>}
      </div>

      {/* 1. Chiffres clés */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicateur titre="Avancement global" valeur={pct(global, 1)}>
          <span className="mb-1 block h-1.5 overflow-hidden rounded-full bg-graphe-piste">
            <span className="block h-full bg-graphe-rempli" style={{ width: `${global ?? 0}%` }} />
          </span>
          {r !== null ? `${r >= 0 ? "+" : ""}${r.toFixed(1).replace(".", ",")} pt par semaine (4 dernières sem.)` : "Source : MOE"}
        </Indicateur>
        <Indicateur titre="Chantiers terminés" valeur={<>{termines}<span className="text-lg font-normal text-texte-3"> / {n}</span></>} ton="text-succes">
          dont {receptionnes} réceptionné{receptionnes > 1 ? "s" : ""}
        </Indicateur>
        <Indicateur
          titre="Chantiers arrêtés"
          valeur={arretes}
          ton={arretes ? "text-danger" : undefined}
          href={arretes ? `/alertes?famille=presence${suffixeFiltre}` : undefined}
        >
          {pct(n ? (100 * arretes) / n : null)} des sites
          {arretes > 0 && <span className="ml-1 inline-flex items-center gap-0.5 font-semibold text-accent">voir <ArrowRight className="h-3 w-3" /></span>}
        </Indicateur>
        <Indicateur
          titre="Sites à suivre"
          valeur={aSuivre}
          ton={aSuivre ? "text-alerte" : undefined}
          href={`/alertes${lotMoe ? `?lot_moe=${lotMoe}` : ""}`}
        >
          au moins une alerte critique (arrêt, sécurité, qualité, retard, écart)
          <span className="ml-1 inline-flex items-center gap-0.5 font-semibold text-accent">détail <ArrowRight className="h-3 w-3" /></span>
        </Indicateur>
      </div>

      {/* 2. Tendance et état */}
      <div className="grid gap-4 xl:grid-cols-[3fr,2fr]">
        <Bloc
          titre="Évolution de l'avancement global"
          aide="Avancement pondéré par lot, à la fin de chaque semaine, d'après le dernier rapport MOE connu de chaque site."
        >
          {evolution ? <CourbeEvolution serie={evolution} /> : <p className="py-16 text-center text-sm text-texte-2"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Calcul…</p>}
        </Bloc>
        <Bloc titre="État des chantiers" aide={`Statut du dernier rapport MOE, sur ${n} sites.`}>
          <div className="space-y-0.5">
            {ORDRE_STATUTS.map((s) => (
              <LigneEffectif
                key={s.cle}
                libelle={s.libelle}
                couleur={couleurStatut(s.cle === "aucun" ? null : s.cle)}
                nombre={compte(s.cle)}
                total={n}
                href={s.cle === "arrete" ? `/alertes?famille=presence${suffixeFiltre}` : s.cle === "aucun" ? `/suivi${lotMoe ? `?lot_moe=${lotMoe}` : ""}` : undefined}
              />
            ))}
          </div>
        </Bloc>
      </div>

      {/* 3. Corps d'état et avancement de chaque lot (filtre commun) */}
      <section>
        <div className="grid gap-4 xl:grid-cols-2">
          <Bloc
            titre="Avancement par corps d'état"
            aide={`${lotVolet ? `Lot ${lotVolet.id} – ${lotVolet.nom}` : moeVolet ? `Lot MOE ${moeVolet}` : "Tous les lots"} : nombre de sites où chaque corps d'état est terminé, en cours ou pas commencé (un site sans rapport MOE compte « pas commencé »). À droite, l'avancement du corps d'état, pondéré par les montants du DQE.`}
          >
            <div className="mb-3 flex flex-wrap items-end gap-3">
              <label>
                <span className="etiquette">Lot MOE</span>
                <select
                  value={moeVolet ?? ""}
                  onChange={(e) => {
                    setMoeVolet(e.target.value ? Number(e.target.value) : null);
                    setLotChoisi(null);
                  }}
                  className="champ py-1.5"
                >
                  <option value="">Tous</option>
                  {lotsMoe.map((m) => (
                    <option key={m.id} value={m.id}>
                      Lot MOE {m.id}
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-0 max-w-full">
                <span className="etiquette">Lot de travaux</span>
                <select value={lotChoisi ?? ""} onChange={(e) => setLotChoisi(e.target.value ? Number(e.target.value) : null)} className="champ py-1.5">
                  <option value="">Tous{moeVolet ? ` (lot MOE ${moeVolet})` : ""}</option>
                  {lotsVolet.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.id} · {l.nom}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <StadesCorpsEtat lignes={lignesStades} />
          </Bloc>
          <Bloc
            titre="Avancement global de chaque lot"
            aide="Avancement de chaque lot de travaux, pondéré par le montant de ses sites. Survolez une colonne pour le détail ; cliquez dessus pour afficher ce lot dans le volet « corps d'état »."
          >
            <AvancementLots lots={lotsVolet} global={globalVolet} retard={RETARD_LOT_POINTS} lotChoisi={lotChoisi} choisir={setLotChoisi} />
          </Bloc>
        </div>
      </section>

      {/* 4. Carte */}
      <Bloc titre="Carte des sites">
        <CarteSites sites={filtres} lotsMoe={lotsMoe} lotMoe={lotMoe} onLotMoe={setLotMoe} />
      </Bloc>

      {/* 5. Remplissage des formulaires (en bas de page) */}
      {remplissage && remplissagePerimetre && (
        <Bloc
          titre="Remplissage des formulaires"
          source={false}
          aide="Part des formulaires attendus effectivement reçus, par acteur. Un formulaire n'est attendu que si l'acteur a déclaré le chantier « en cours » dans son dernier formulaire (voir l'encadré)."
        >
          <Remplissage
            syntheses={remplissagePerimetre.syntheses}
            dateRef={remplissage.dateRef}
            nbSuivis={remplissagePerimetre.nbSuivis}
            lotMoe={lotMoe}
          />
        </Bloc>
      )}
    </div>
  );
}
