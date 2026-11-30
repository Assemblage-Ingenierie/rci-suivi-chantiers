import Link from "next/link";
import { KeyRound, ShieldCheck, UserCheck, Users } from "lucide-react";
import { exigerRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { RoleUtilisateur } from "@/lib/constants";
import { EnPreparation } from "@/components/EnPreparation";
import { ListeComptes, type CompteAdmin } from "@/components/admin/ListeComptes";
import { GestionStagiaires, type Stagiaire } from "@/components/admin/GestionStagiaires";
import { SchemaDroits } from "@/components/admin/SchemaDroits";
import { MARQUE } from "@/theme/marque";

export const metadata = { title: `Administration — ${MARQUE.titreNavigateur}` };

const ONGLETS = [
  { cle: "comptes", libelle: "Comptes", icone: Users },
  { cle: "stagiaires", libelle: "Stagiaires et sites", icone: UserCheck },
  { cle: "droits", libelle: "Droits par profil", icone: ShieldCheck },
] as const;
type Onglet = (typeof ONGLETS)[number]["cle"];

const moyenne = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);

/**
 * Administration : comptes (validation, suspension), sites supervisés par les
 * stagiaires UG et schéma des droits de chaque profil.
 */
export default async function PageAdministration({ searchParams }: { searchParams: { onglet?: string } }) {
  const moi = await exigerRole(["admin"]);
  const onglet: Onglet = ONGLETS.some((o) => o.cle === searchParams.onglet) ? (searchParams.onglet as Onglet) : "comptes";
  const supabase = createClient();
  const [{ data: profils }, { data: sites }, { data: lots }, { data: affectations }] = await Promise.all([
    supabase
      .from("chantierci_profiles")
      .select("id, nom_complet, email, identifiant, role, statut_compte, lot_moe_id")
      .order("created_at", { ascending: false })
      .range(0, 999),
    supabase.from("chantierci_sites").select("id, code, nom, lot_id, lot_moe_id, localite").eq("actif", true).order("code").range(0, 999),
    supabase.from("chantierci_lots").select("id, nom").order("id"),
    supabase.from("chantierci_affectations").select("profile_id, site_id").range(0, 9999),
  ]);
  const liste = profils ?? [];
  const listeSites = sites ?? [];
  const affs = affectations ?? [];

  const sitesParCompte = new Map<string, number>();
  for (const a of affs) sitesParCompte.set(a.profile_id, (sitesParCompte.get(a.profile_id) ?? 0) + 1);
  const comptes: CompteAdmin[] = liste.map((p) => ({
    id: p.id,
    nom: p.nom_complet,
    connexion: p.identifiant ?? p.email,
    role: p.role as RoleUtilisateur,
    statut: p.statut_compte,
    lot_moe_id: p.lot_moe_id,
    sites: sitesParCompte.get(p.id) ?? 0,
  }));

  const stagiaires: Stagiaire[] = liste
    .filter((p) => p.role === "ug_stagiaire")
    .map((p) => ({ id: p.id, nom: p.nom_complet, email: p.email, statut: p.statut_compte }))
    .sort((a, b) => (a.nom || a.email).localeCompare(b.nom || b.email, "fr"));
  const idsStagiaires = new Set(stagiaires.map((s) => s.id));
  const affStagiaires = affs.filter((a) => idsStagiaires.has(a.profile_id));
  const sitesCouverts = new Set(affStagiaires.map((a) => a.site_id));

  const enAttente = comptes.filter((c) => c.statut === "en_attente").length;
  const actifs = comptes.filter((c) => c.statut === "actif");
  const comptesParProfil: Partial<Record<RoleUtilisateur, number>> = {};
  for (const c of actifs) comptesParProfil[c.role] = (comptesParProfil[c.role] ?? 0) + 1;

  // Nombre de sites visibles par un compte type de chaque profil.
  const moyAff = (role: RoleUtilisateur) => moyenne(comptes.filter((c) => c.role === role && c.sites).map((c) => c.sites));
  const sitesDuLotMoe = (lot: number) => listeSites.filter((s) => s.lot_moe_id === lot).length;
  const chefs = comptes.filter((c) => c.role === "moe_chef" && c.lot_moe_id);
  const sitesParProfil: Partial<Record<RoleUtilisateur, number | null>> = {
    cstc: 1,
    moe_controleur: moyAff("moe_controleur"),
    moe_chef: chefs.length ? moyenne(chefs.map((c) => sitesDuLotMoe(c.lot_moe_id!))) : listeSites.length / 4,
    ug_stagiaire: moyAff("ug_stagiaire"),
    ug: listeSites.length,
    admin: listeSites.length,
  };

  return (
    <div className="mx-auto max-w-[1400px] p-4 lg:p-6">
      <h1 className="text-2xl font-bold">Administration</h1>
      <p className="mb-4 text-sm text-texte-2">Comptes des utilisateurs, sites supervisés par les stagiaires UG et droits de chaque profil.</p>

      {/* Chiffres clés */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Chiffre titre="Comptes actifs" valeur={actifs.length} detail={`${comptes.length} comptes au total`} />
        <Chiffre
          titre="En attente de validation"
          valeur={enAttente}
          detail={enAttente ? "à valider dans l'onglet Comptes" : "aucune demande"}
          ton={enAttente ? "text-alerte" : undefined}
          href={enAttente ? "/administration?onglet=comptes" : undefined}
        />
        <Chiffre
          titre="Stagiaires UG"
          valeur={stagiaires.length}
          detail={`${stagiaires.filter((s) => !sitesParCompte.get(s.id)).length} sans site affecté`}
          href="/administration?onglet=stagiaires"
        />
        <Chiffre
          titre="Sites suivis par un stagiaire"
          valeur={sitesCouverts.size}
          detail={`${listeSites.length - sitesCouverts.size} sites sans stagiaire sur ${listeSites.length}`}
          href="/administration?onglet=stagiaires"
        />
      </div>

      {/* Onglets */}
      <nav className="mb-4 flex gap-1 border-b border-bordure" aria-label="Sections de l'administration">
        {ONGLETS.map(({ cle, libelle, icone: Icone }) => (
          <Link
            key={cle}
            href={`/administration?onglet=${cle}`}
            aria-current={onglet === cle ? "page" : undefined}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${
              onglet === cle ? "border-menu-actif text-pateb-bleu" : "border-transparent text-texte-2 hover:border-bordure-forte hover:text-texte"
            }`}
          >
            <Icone className="h-4 w-4" />
            {libelle}
          </Link>
        ))}
      </nav>

      {onglet === "comptes" && (
        <div className="space-y-4">
          <ListeComptes comptes={comptes} moi={moi.id} />
          <p className="flex items-start gap-2 text-sm text-texte-2">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
            Les utilisateurs MOE, UG et stagiaires UG créent leur compte avec « Demander un accès » sur la page de connexion,
            puis vous le validez ici. Les comptes CSTC (identifiant + code PIN) seront créés depuis cet écran à l&apos;étape 3.
          </p>
        </div>
      )}

      {onglet === "stagiaires" && (
        <div className="space-y-2">
          <p className="text-sm text-texte-2">
            Chaque stagiaire ne voit que les sites cochés ici et n&apos;y remplit que la fiche UG. Choisissez un stagiaire, cochez
            ses sites (ou un lot entier), puis enregistrez.
          </p>
          <GestionStagiaires stagiaires={stagiaires} sites={listeSites} lots={lots ?? []} affectations={affStagiaires} />
        </div>
      )}

      {onglet === "droits" && (
        <SchemaDroits sitesParProfil={sitesParProfil} comptesParProfil={comptesParProfil} totalSites={listeSites.length} />
      )}

      <div className="mt-8">
        <EnPreparation titre="Suite de la gestion : étape 3 de la refonte">
          Création des comptes CSTC (identifiant + PIN), affectation des sites aux CSTC et aux contrôleurs MOE, édition de la
          liste des sites, poids des lots et des corps d&apos;état.
        </EnPreparation>
      </div>
    </div>
  );
}

function Chiffre({
  titre,
  valeur,
  detail,
  ton,
  href,
}: {
  titre: string;
  valeur: number;
  detail: string;
  ton?: string;
  href?: string;
}) {
  const contenu = (
    <>
      <p className="text-sm text-texte-2">{titre}</p>
      <p className={`font-titre text-3xl font-bold tabular-nums ${ton ?? ""}`}>{valeur}</p>
      <p className="text-xs text-texte-3">{detail}</p>
    </>
  );
  return href ? (
    <Link href={href} className="carte block p-4 transition hover:ring-2 hover:ring-accent/30">
      {contenu}
    </Link>
  ) : (
    <div className="carte p-4">{contenu}</div>
  );
}
