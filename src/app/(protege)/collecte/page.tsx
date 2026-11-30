import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { exigerRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EtiquettesSite, type SiteResume } from "@/components/FicheSite";
import { EnPreparation } from "@/components/EnPreparation";
import { MARQUE } from "@/theme/marque";

export const metadata = { title: `Mes sites — ${MARQUE.titreNavigateur}` };

const dateCourte = (d: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(`${d}T00:00:00`));

/**
 * Accueil des stagiaires UG chargés de la collecte : leurs sites (affectations,
 * RLS), groupés par lot de travaux, avec la date de la dernière fiche UG.
 */
export default async function PageCollecte() {
  const profil = await exigerRole(["ug_stagiaire"]);
  const supabase = createClient();
  const [{ data }, { data: fiches }] = await Promise.all([
    supabase
      .from("chantierci_sites")
      .select("id, code, nom, region, departement, localite, electricite, type_latrines, lot_id, lot_moe_id, lot:chantierci_lots(nom)")
      .order("code")
      .range(0, 499),
    // Fiches UG visibles par le stagiaire (celles de ses sites), les plus récentes d'abord.
    supabase.from("chantierci_visites").select("site_id, date_visite").eq("source", "ug").order("date_visite", { ascending: false }).range(0, 4999),
  ]);
  const sites = (data ?? []) as (SiteResume & { id: string })[];
  const derniere = new Map<string, string>();
  for (const f of fiches ?? []) if (!derniere.has(f.site_id)) derniere.set(f.site_id, f.date_visite);

  const parLot = new Map<number, (SiteResume & { id: string })[]>();
  for (const s of sites) parLot.set(s.lot_id, [...(parLot.get(s.lot_id) ?? []), s]);

  return (
    <div>
      <div className="bg-accent px-4 pb-5 pt-4 text-sur-accent">
        <p className="text-sm opacity-80">Unité de gestion · Stagiaire chargé de la collecte</p>
        <h1 className="mt-0.5 text-2xl font-bold">Mes sites</h1>
        <p className="mt-1 text-sm opacity-90">
          {profil.nom_complet ? `${profil.nom_complet} · ` : ""}
          {sites.length} site{sites.length > 1 ? "s" : ""} · {parLot.size} lot{parLot.size > 1 ? "s" : ""} de travaux
        </p>
      </div>

      <div className="space-y-5 p-4">
        {sites.length === 0 && (
          <EnPreparation titre="Aucun site ne vous est encore attribué">
            L&apos;administrateur doit vous affecter les sites que vous supervisez.
          </EnPreparation>
        )}

        {[...parLot.entries()].map(([lot, liste]) => (
          <section key={lot}>
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-texte-2">
              Lot {lot} · {liste[0].lot?.nom} <span className="font-normal">({liste.length})</span>
            </h2>
            <ul className="carte divide-y divide-bordure">
              {liste.map((s) => {
                const d = derniere.get(s.id);
                return (
                  <li key={s.code}>
                    <Link href={`/site/${s.code}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{s.nom}</p>
                        <p className="mb-1.5 text-sm text-texte-2">
                          {s.code} · {s.localite || s.departement} ·{" "}
                          {d ? `dernière fiche UG le ${dateCourte(d)}` : <span className="text-alerte">aucune fiche UG</span>}
                        </p>
                        <EtiquettesSite site={s} />
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-texte-3" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
