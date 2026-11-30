import { ExternalLink, FileText } from "lucide-react";
import { exigerRole } from "@/lib/auth";
import { estProfilTerrain } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { cheminDocument, DOCUMENTATION, PLANS_MASSE, PROFILS_DOCUMENTATION } from "@/lib/documentation";
import { ListePlansMasse, type SitePlan } from "@/components/documentation/ListePlansMasse";
import { LienPdf } from "@/components/documentation/LienPdf";
import { MARQUE } from "@/theme/marque";

export const metadata = { title: `Documentation — ${MARQUE.titreNavigateur}` };

/**
 * Documentation du projet (tous les profils sauf le CSTC) : CCTP, plans types
 * classés par ouvrage, et plans de masse des sites visibles par l'utilisateur.
 */
export default async function PageDocumentation() {
  const profil = await exigerRole(PROFILS_DOCUMENTATION);
  const terrain = estProfilTerrain(profil.role);
  const supabase = createClient();
  // Sites visibles (règles de la base : affectations, lot MOE ou tous).
  const [{ data: sites }, { data: lots }] = await Promise.all([
    supabase
      .from("chantierci_sites")
      .select("code, nom, localite, departement, region, lot_id, lot_moe_id")
      .eq("actif", true)
      .order("code")
      .range(0, 999),
    supabase.from("chantierci_lots").select("id, nom, entreprise:chantierci_entreprises(nom)").order("id"),
  ]);
  const avecPlan: SitePlan[] = (sites ?? [])
    .filter((s) => s.code in PLANS_MASSE)
    .map((s) => ({ ...s, titre: PLANS_MASSE[s.code] }));
  const sansPlan = (sites ?? []).length - avecPlan.length;

  return (
    <div className={terrain ? "space-y-6 p-4" : "space-y-6 p-4 lg:p-8"}>
      <div>
        <h1 className="text-2xl font-bold">Documentation</h1>
        <p className="text-sm text-texte-2">
          CCTP et plans types du projet, plans de masse des sites. Cliquez sur un document pour l&apos;afficher ; vous pourrez ensuite le télécharger.
        </p>
      </div>

      {DOCUMENTATION.map((c) => (
        <section key={c.cle}>
          <h2 className="text-lg font-bold">{c.titre}</h2>
          <p className="mb-3 text-sm text-texte-2">{c.description}</p>
          <ul className={`grid gap-3 ${terrain ? "sm:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"}`}>
            {c.documents.map((d) => (
              <li key={d.fichier}>
                <LienPdf
                  href={cheminDocument(d.fichier, "pdf")}
                  titre={`${d.numero ? `${d.numero} · ` : ""}${d.titre}`}
                  className="carte group flex h-full flex-col overflow-hidden transition hover:ring-2 hover:ring-accent/30"
                >
                  <span className="relative block aspect-[3/2] overflow-hidden border-b border-bordure bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cheminDocument(d.fichier, "jpg")} alt="" loading="lazy" className="h-full w-full object-contain p-1" />
                    {d.numero && (
                      <span className="absolute left-2 top-2 rounded bg-pateb-bleu px-1.5 py-0.5 text-xs font-bold text-white">{d.numero}</span>
                    )}
                  </span>
                  <span className="flex flex-1 flex-col gap-1 p-3">
                    <span className="flex items-start gap-2 font-semibold group-hover:text-accent">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className="flex-1">{d.titre}</span>
                      <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-texte-3 group-hover:text-accent" />
                    </span>
                    <span className="text-sm text-texte-2">{d.description}</span>
                    <span className="mt-auto pt-1 text-xs text-texte-3">{d.version}</span>
                  </span>
                </LienPdf>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section>
        <h2 className="text-lg font-bold">Plans de masse des sites</h2>
        <p className="mb-3 text-sm text-texte-2">
          {terrain ? "Vos sites" : "Tous les sites"} : {avecPlan.length} plan{avecPlan.length > 1 ? "s" : ""}
          {sansPlan > 0 && ` (${sansPlan} site${sansPlan > 1 ? "s" : ""} sans plan de masse dans le dossier)`}. Un même plan peut
          couvrir deux ou trois écoles voisines.
        </p>
        <ListePlansMasse
          sites={avecPlan}
          lots={(lots ?? []).map((l) => ({ id: l.id, nom: l.nom, entreprise: l.entreprise?.nom ?? "" }))}
        />
      </section>
    </div>
  );
}
