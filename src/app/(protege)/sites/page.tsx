import Link from "next/link";
import { exigerRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { requeteEnCache, TAGS_CACHE } from "@/lib/cache";
import { chargerReferentielCalcul } from "@/lib/formulaires/chargement";
import { corpsEtatSites, type SegmentCorpsEtat } from "@/lib/formulaires/avancement";
import { MARQUE } from "@/theme/marque";
import { TableauSites, type LigneSite } from "./TableauSites";

export const metadata = { title: `Sites — ${MARQUE.titreNavigateur}` };

/**
 * Référentiel des 387 sites (issu du DAO). Consultable par l'UG et l'admin ;
 * modifiable uniquement par l'admin (Administration → Sites).
 */
/** [montant, réalisé] (FCFA, arrondis) par corps d'état, dans l'ordre des corps d'état. */
const compacter = (segments: SegmentCorpsEtat[]) => segments.map((g) => [g.code, Math.round(g.montant), Math.round(g.realise)] as [string, number, number]);

export default async function PageSites() {
  const profil = await exigerRole(["ug", "admin"]);
  const supabase = createClient();
  const [{ data: sites }, { data: lots }, { data: etats }, { postes, corps }] = await Promise.all([
    supabase
      .from("chantierci_sites")
      .select("id, code, nom, region, departement, localite, zone, electricite, type_latrines, lot_id, lot_moe_id, a_verifier")
      .order("code")
      .range(0, 999),
    requeteEnCache("lots-entreprises", TAGS_CACHE.referentiel, () =>
      supabase.from("chantierci_lots").select("id, nom, entreprise:chantierci_entreprises(nom)").order("id")
    ),
    requeteEnCache("etat-sites-liste", TAGS_CACHE.chantiers, () =>
      supabase.from("chantierci_v_etat_sites").select("id, moe_avancement, moe_statut, moe_date, moe_postes").range(0, 999)
    ),
    chargerReferentielCalcul(supabase),
  ]);
  const etatParSite = new Map((etats ?? []).map((e) => [e.id, e]));
  const lignes: LigneSite[] = (sites ?? []).map((s) => {
    const e = etatParSite.get(s.id);
    return {
      ...s,
      avancement: e?.moe_avancement === null || e?.moe_avancement === undefined ? null : Number(e.moe_avancement),
      statut: e?.moe_statut ?? null,
      date_rapport: e?.moe_date ?? null,
      // Diagramme par corps d'état calculé ici ; envoyé en compact : [montant, réalisé]
      // par corps d'état, dans l'ordre de `corps` (le navigateur ne reçoit pas les postes).
      parts: e?.moe_postes
        ? compacter(corpsEtatSites([{ electricite: s.electricite, type_latrines: s.type_latrines, postes: e.moe_postes }], postes, corps))
        : [],
    };
  });

  return (
    <div className="p-4 lg:p-8">
      <h1 className="text-2xl font-bold">Sites</h1>
      <p className="mb-6 text-sm text-texte-2">
        Liste consolidée à partir du DAO (tableau d&apos;allotissement).{" "}
        Cliquez sur un site pour voir ses formulaires
        {profil.role === "admin" ? " et en saisir (CSTC, MOE ou UG)." : " et saisir une fiche UG."}{" "}
        {profil.role === "admin" ? (
          <>
            Pour modifier un site (position GPS, date de début…), passez par{" "}
            <Link href="/administration?onglet=sites" className="font-semibold text-accent underline">
              Administration → Sites
            </Link>
            .
          </>
        ) : (
          "Seul l'administrateur peut modifier cette liste."
        )}
      </p>
      <TableauSites
        sites={lignes}
        corps={corps.map((c) => ({ code: c.code, libelle: c.libelle }))}
        lots={(lots ?? []).map((l) => ({ id: l.id, nom: l.nom, entreprise: l.entreprise?.nom ?? "" }))}
      />
    </div>
  );
}
