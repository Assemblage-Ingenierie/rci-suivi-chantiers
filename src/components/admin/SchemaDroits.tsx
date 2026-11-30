import { Check, Eye, Minus, Monitor, PenLine, Smartphone } from "lucide-react";
import { LIBELLES_ROLES, type RoleUtilisateur } from "@/lib/constants";
import type { SourceFormulaire } from "@/lib/formulaires/types";
import { droitsProfil, ORDRE_PROFILS } from "@/lib/profils";

const SOURCES: { cle: SourceFormulaire; libelle: string; detail: string; classe: string }[] = [
  { cle: "moe", libelle: "MOE", detail: "Rapport de visite MOE", classe: "bg-source-moe text-[#2B1A00]" },
  { cle: "cstc", libelle: "CSTC", detail: "Signalement CSTC", classe: "bg-source-cstc text-white" },
  { cle: "ug", libelle: "UG", detail: "Fiche de visite UG", classe: "bg-source-ug text-white" },
];
const chip = (s: SourceFormulaire) => {
  const d = SOURCES.find((x) => x.cle === s)!;
  return (
    <span key={s} className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-bold ${d.classe}`}>
      {d.libelle}
    </span>
  );
};

/** Couleur d'en-tête de chaque profil (couleur de sa source d'information). */
const TEINTE: Record<RoleUtilisateur, string> = {
  cstc: "bg-source-cstc text-white",
  moe_controleur: "bg-source-moe text-[#2B1A00]",
  moe_chef: "bg-source-moe text-[#2B1A00]",
  ug_stagiaire: "bg-source-ug/80 text-white",
  ug: "bg-source-ug text-white",
  admin: "bg-texte text-white",
};
const NOM_COURT: Record<RoleUtilisateur, string> = {
  cstc: "CSTC",
  moe_controleur: "Contrôleur MOE",
  moe_chef: "Chef de mission MOE",
  ug_stagiaire: "Stagiaire UG",
  ug: "UG",
  admin: "Administrateur",
};

/**
 * Schéma des accès : périmètre de sites de chaque profil (barres à l'échelle),
 * matrice des droits et tableau « qui remplit / qui consulte » chaque formulaire.
 */
export function SchemaDroits({
  sitesParProfil,
  comptesParProfil,
  totalSites,
}: {
  /** Nombre de sites visibles par un compte type de chaque profil (moyenne des comptes existants). */
  sitesParProfil: Partial<Record<RoleUtilisateur, number | null>>;
  comptesParProfil: Partial<Record<RoleUtilisateur, number>>;
  totalSites: number;
}) {
  const profils = ORDRE_PROFILS.map(droitsProfil);

  return (
    <div className="space-y-6">
      {/* 1. Périmètre */}
      <section className="carte p-4">
        <h3 className="font-bold">Sites visibles par profil</h3>
        <p className="mb-3 text-sm text-texte-2">
          Barres à l&apos;échelle des {totalSites} sites. Les profils marqués « affectations » ne voient que les sites cochés
          pour eux dans l&apos;onglet Stagiaires et sites (ou, pour les CSTC et contrôleurs MOE, à l&apos;étape 3).
        </p>
        <div className="space-y-2">
          {profils.map((p) => {
            const n = sitesParProfil[p.role];
            const part = n === null || n === undefined ? 0 : Math.max(0.6, (100 * n) / totalSites);
            return (
              <div key={p.role} className="grid grid-cols-[11rem,1fr,17rem] items-center gap-3 text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  <span className={`h-3 w-3 shrink-0 rounded-sm ${TEINTE[p.role].split(" ")[0]}`} aria-hidden />
                  {NOM_COURT[p.role]}
                </span>
                <span className="relative h-4 rounded-sm bg-graphe-piste">
                  <span className={`absolute inset-y-0 left-0 rounded-sm ${TEINTE[p.role].split(" ")[0]}`} style={{ width: `${part}%` }} />
                </span>
                <span className="text-texte-2">
                  {p.perimetre}
                  {n !== null && n !== undefined && p.affectations && p.role !== "cstc" && (
                    <span className="text-texte-3"> · {n.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} en moyenne</span>
                  )}
                  {n !== null && n !== undefined && p.role === "moe_chef" && <span className="text-texte-3"> · ~{Math.round(n)}</span>}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Formulaires : qui remplit, qui consulte */}
      <section className="carte overflow-x-auto p-4">
        <h3 className="font-bold">Formulaires : qui remplit, qui consulte</h3>
        <p className="mb-3 text-sm text-texte-2">
          Chacun ne voit les formulaires que de ses propres sites. Les stagiaires UG ne voient pas les rapports MOE ni les
          signalements CSTC, pour garder un constat indépendant.
        </p>
        <table className="w-full min-w-[46rem] table-fixed text-sm">
          <thead>
            <tr>
              <th className="w-48 py-2 text-left font-semibold text-texte-2">Formulaire</th>
              {profils.map((p) => (
                <th key={p.role} className="px-1 py-2">
                  <span className={`block rounded px-1.5 py-1 text-xs font-semibold ${TEINTE[p.role]}`}>{NOM_COURT[p.role]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-bordure">
            {SOURCES.map((s) => (
              <tr key={s.cle}>
                <td className="py-2">
                  {chip(s.cle)} <span className="ml-1">{s.detail}</span>
                </td>
                {profils.map((p) => {
                  const saisit = p.saisit.includes(s.cle);
                  const voit = p.consulte.includes(s.cle);
                  return (
                    <td key={p.role} className="py-2 text-center">
                      {saisit ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-succes-clair px-2 py-0.5 text-xs font-semibold text-succes">
                          <PenLine className="h-3.5 w-3.5" /> remplit
                        </span>
                      ) : voit ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-info-clair px-2 py-0.5 text-xs font-semibold text-info">
                          <Eye className="h-3.5 w-3.5" /> consulte
                        </span>
                      ) : (
                        <Minus className="mx-auto h-4 w-4 text-texte-3" aria-label="aucun accès" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-texte-3">« Remplit » inclut la consultation.</p>
      </section>

      {/* 3. Matrice complète */}
      <section className="carte overflow-x-auto p-4">
        <h3 className="mb-3 font-bold">Détail des droits</h3>
        <table className="w-full min-w-[60rem] table-fixed text-sm">
          <thead>
            <tr>
              <th className="w-40" />
              {profils.map((p) => (
                <th key={p.role} className="px-1 pb-2 align-bottom">
                  <span className={`block rounded px-2 py-1.5 text-xs font-semibold ${TEINTE[p.role]}`}>
                    {NOM_COURT[p.role]}
                    {LIBELLES_ROLES[p.role] !== NOM_COURT[p.role] && (
                      <span className="block text-[11px] font-normal opacity-80">{LIBELLES_ROLES[p.role]}</span>
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-bordure align-top">
            <Ligne titre="Interface">
              {profils.map((p) => (
                <td key={p.role} className="px-2 py-2">
                  <span className="inline-flex items-center gap-1.5">
                    {p.interfaceType === "terrain" ? <Smartphone className="h-4 w-4 text-texte-2" /> : <Monitor className="h-4 w-4 text-texte-2" />}
                    {p.interfaceType === "terrain" ? "Terrain (téléphone)" : "Bureau"}
                  </span>
                </td>
              ))}
            </Ligne>
            <Ligne titre="Création du compte">
              {profils.map((p) => (
                <td key={p.role} className="px-2 py-2 text-texte-2">
                  {p.creation}
                </td>
              ))}
            </Ligne>
            <Ligne titre="Sites visibles">
              {profils.map((p) => (
                <td key={p.role} className="px-2 py-2">
                  {p.perimetre}
                  {p.affectations && <span className="mt-0.5 block text-xs text-alerte">par affectations</span>}
                </td>
              ))}
            </Ligne>
            <Ligne titre="Remplit">
              {profils.map((p) => (
                <td key={p.role} className="space-x-1 px-2 py-2">
                  {p.saisit.map(chip)}
                </td>
              ))}
            </Ligne>
            <Ligne titre="Consulte">
              {profils.map((p) => (
                <td key={p.role} className="space-x-1 px-2 py-2">
                  {p.consulte.map(chip)}
                </td>
              ))}
            </Ligne>
            <Ligne titre="Modifie">
              {profils.map((p) => (
                <td key={p.role} className="px-2 py-2 text-texte-2">
                  {p.modifie}
                </td>
              ))}
            </Ligne>
            <Ligne titre="Onglets du menu">
              {profils.map((p) => (
                <td key={p.role} className="px-2 py-2">
                  <ul className="space-y-0.5">
                    {p.onglets.map((o) => (
                      <li key={o} className="flex items-center gap-1 text-xs">
                        <Check className="h-3 w-3 shrink-0 text-succes" />
                        {o}
                      </li>
                    ))}
                  </ul>
                </td>
              ))}
            </Ligne>
            <Ligne titre="Comptes actifs">
              {profils.map((p) => (
                <td key={p.role} className="px-2 py-2 text-lg font-bold tabular-nums">
                  {comptesParProfil[p.role] ?? 0}
                </td>
              ))}
            </Ligne>
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Ligne({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <tr>
      <th scope="row" className="py-2 pr-2 text-left text-xs font-semibold uppercase tracking-wide text-texte-2">
        {titre}
      </th>
      {children}
    </tr>
  );
}
