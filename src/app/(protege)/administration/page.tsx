import Link from "next/link";
import { KeyRound, MapPinned, ShieldCheck, SlidersHorizontal, UserCheck, Users } from "lucide-react";
import { exigerRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { RoleUtilisateur } from "@/lib/constants";
import { ListeComptes, type CompteAdmin } from "@/components/admin/ListeComptes";
import { NouveauCompteCstc } from "@/components/admin/NouveauCompteCstc";
import { GestionAffectations, type CompteAffectable, type TypeAffecte } from "@/components/admin/GestionAffectations";
import { GestionSites, type SiteAdmin } from "@/components/admin/GestionSites";
import { Parametres } from "@/components/admin/Parametres";
import { SchemaDroits } from "@/components/admin/SchemaDroits";
import { MARQUE } from "@/theme/marque";

export const metadata = { title: `Administration — ${MARQUE.titreNavigateur}` };

const ONGLETS = [
  { cle: "comptes", libelle: "Comptes", icone: Users },
  { cle: "affectations", libelle: "Affectations", icone: UserCheck },
  { cle: "sites", libelle: "Sites", icone: MapPinned },
  { cle: "parametres", libelle: "Paramètres", icone: SlidersHorizontal },
  { cle: "droits", libelle: "Droits par profil", icone: ShieldCheck },
] as const;
type Onglet = (typeof ONGLETS)[number]["cle"];
const AFFECTES: TypeAffecte[] = ["ug_stagiaire", "moe_controleur", "cstc"];

const moyenne = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);

/**
 * Administration (étape 3) : comptes (création des CSTC, validation, profil),
 * affectations des sites, liste des sites, paramètres (entreprises, poids,
 * montants DQE, seuils) et schéma des droits de chaque profil.
 */
export default async function PageAdministration({ searchParams }: { searchParams: { onglet?: string } }) {
  const moi = await exigerRole(["admin"]);
  const onglet: Onglet = ONGLETS.some((o) => o.cle === searchParams.onglet) ? (searchParams.onglet as Onglet) : "comptes";
  const supabase = createClient();
  const [{ data: profils }, { data: sites }, { data: lots }, { data: affectations }] = await Promise.all([
    supabase
      .from("chantierci_profiles")
      .select("id, nom_complet, email, identifiant, telephone, role, statut_compte, lot_moe_id")
      .order("created_at", { ascending: false })
      .range(0, 999),
    supabase
      .from("chantierci_sites")
      .select("id, code, nom, region, departement, localite, lot_id, lot_moe_id, electricite, type_latrines, latitude, longitude, date_debut, a_verifier, actif")
      .order("code")
      .range(0, 999),
    supabase.from("chantierci_lots").select("id, nom, entreprise_id, poids").order("id"),
    supabase.from("chantierci_affectations").select("profile_id, site_id").range(0, 9999),
  ]);
  const liste = profils ?? [];
  const tousSites = (sites ?? []) as SiteAdmin[];
  const sitesActifs = tousSites.filter((s) => s.actif);
  const affs = affectations ?? [];

  const sitesParCompte = new Map<string, number>();
  for (const a of affs) sitesParCompte.set(a.profile_id, (sitesParCompte.get(a.profile_id) ?? 0) + 1);
  const comptes: CompteAdmin[] = liste.map((p) => ({
    id: p.id,
    nom: p.nom_complet,
    connexion: p.identifiant ?? p.email,
    telephone: p.telephone,
    role: p.role as RoleUtilisateur,
    statut: p.statut_compte,
    lot_moe_id: p.lot_moe_id,
    sites: sitesParCompte.get(p.id) ?? 0,
  }));
  const affectables: CompteAffectable[] = comptes
    .filter((c) => AFFECTES.includes(c.role as TypeAffecte))
    .map((c) => ({ id: c.id, nom: c.nom, connexion: c.connexion, statut: c.statut, role: c.role as TypeAffecte }));
  const roleParId = new Map(comptes.map((c) => [c.id, c.role]));
  const sitesSuivis = (role: RoleUtilisateur) => new Set(affs.filter((a) => roleParId.get(a.profile_id) === role).map((a) => a.site_id));

  const enAttente = comptes.filter((c) => c.statut === "en_attente").length;
  const actifs = comptes.filter((c) => c.statut === "actif");
  const comptesParProfil: Partial<Record<RoleUtilisateur, number>> = {};
  for (const c of actifs) comptesParProfil[c.role] = (comptesParProfil[c.role] ?? 0) + 1;
  const sansSite = comptes.filter((c) => AFFECTES.includes(c.role as TypeAffecte) && c.statut === "actif" && !c.sites).length;
  const sansDate = sitesActifs.filter((s) => !s.date_debut).length;

  // Données propres à certains onglets.
  const [{ data: entreprises }, { data: postes }, { data: corps }, { data: parametres }] =
    onglet === "parametres"
      ? await Promise.all([
          supabase.from("chantierci_entreprises").select("id, nom").order("nom"),
          supabase.from("chantierci_postes").select("ouvrage, code, libelle, poids, poids_sans_electricite, corps_etat, ordre"),
          supabase.from("chantierci_corps_etat").select("code, libelle").order("ordre"),
          supabase.from("chantierci_parametres").select("cle, valeur, libelle").order("cle"),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  // Sites visibles par un compte type de chaque profil (schéma des droits).
  const moyAff = (role: RoleUtilisateur) => moyenne(comptes.filter((c) => c.role === role && c.sites).map((c) => c.sites));
  const chefs = comptes.filter((c) => c.role === "moe_chef" && c.lot_moe_id);
  const sitesParProfil: Partial<Record<RoleUtilisateur, number | null>> = {
    cstc: 1,
    moe_controleur: moyAff("moe_controleur"),
    moe_chef: chefs.length
      ? moyenne(chefs.map((c) => sitesActifs.filter((s) => s.lot_moe_id === c.lot_moe_id).length))
      : sitesActifs.length / 4,
    ug_stagiaire: moyAff("ug_stagiaire"),
    ug: sitesActifs.length,
    admin: sitesActifs.length,
  };

  return (
    <div className="mx-auto max-w-[1400px] p-4 lg:p-6">
      <h1 className="text-2xl font-bold">Administration</h1>
      <p className="mb-4 text-sm text-texte-2">Comptes, affectations des sites, liste des sites, paramètres de calcul et droits de chaque profil.</p>

      {/* Chiffres clés */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Chiffre titre="Comptes actifs" valeur={actifs.length} detail={`${comptes.length} comptes au total`} href="/administration?onglet=comptes" />
        <Chiffre
          titre="En attente de validation"
          valeur={enAttente}
          detail={enAttente ? "à valider dans l'onglet Comptes" : "aucune demande"}
          ton={enAttente ? "text-alerte" : undefined}
          href="/administration?onglet=comptes"
        />
        <Chiffre
          titre="Comptes sans site"
          valeur={sansSite}
          detail="stagiaires, contrôleurs ou CSTC actifs sans affectation"
          ton={sansSite ? "text-alerte" : undefined}
          href="/administration?onglet=affectations"
        />
        <Chiffre
          titre="Sites sans date de début"
          valeur={sansDate}
          detail={`sur ${sitesActifs.length} sites actifs (planning théorique)`}
          ton={sansDate ? "text-alerte" : undefined}
          href="/administration?onglet=sites"
        />
      </div>

      {/* Onglets */}
      <nav className="mb-4 flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_rgb(var(--c-bordure))]" aria-label="Sections de l'administration">
        {ONGLETS.map(({ cle, libelle, icone: Icone }) => (
          <Link
            key={cle}
            href={`/administration?onglet=${cle}`}
            aria-current={onglet === cle ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${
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
          <NouveauCompteCstc sites={sitesActifs.map((s) => ({ id: s.id, code: s.code, nom: s.nom }))} sitesAvecCstc={sitesSuivis("cstc")} />
          <ListeComptes comptes={comptes} moi={moi.id} />
          <p className="flex items-start gap-2 text-sm text-texte-2">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
            Les utilisateurs MOE, UG et stagiaires UG créent leur compte avec « Demander un accès » sur la page de connexion,
            puis vous le validez ici. Les comptes CSTC (identifiant + code PIN) sont créés par vous, avec « Nouveau compte CSTC ».
          </p>
        </div>
      )}

      {onglet === "affectations" && (
        <div className="space-y-2">
          <p className="text-sm text-texte-2">
            Les stagiaires UG, contrôleurs MOE et CSTC ne voient que les sites qui leur sont affectés ici. Le chef de mission
            MOE voit tout son lot MOE (à choisir dans l&apos;onglet Comptes) ; l&apos;UG et l&apos;admin voient tout.
          </p>
          <GestionAffectations comptes={affectables} sites={sitesActifs} lots={lots ?? []} affectations={affs} />
        </div>
      )}

      {onglet === "sites" && <GestionSites sites={tousSites} lots={lots ?? []} />}

      {onglet === "parametres" && (
        <Parametres
          lots={(lots ?? []).map((l) => ({ ...l, poids: Number(l.poids) }))}
          entreprises={entreprises ?? []}
          postes={(postes ?? []).map((p) => ({
            ...p,
            poids: Number(p.poids),
            poids_sans_electricite: p.poids_sans_electricite === null ? null : Number(p.poids_sans_electricite),
          }))}
          corps={corps ?? []}
          parametres={(parametres ?? []).map((p) => ({ ...p, valeur: Number(p.valeur) }))}
        />
      )}

      {onglet === "droits" && <SchemaDroits sitesParProfil={sitesParProfil} comptesParProfil={comptesParProfil} totalSites={sitesActifs.length} />}
    </div>
  );
}

function Chiffre({ titre, valeur, detail, ton, href }: { titre: string; valeur: number; detail: string; ton?: string; href: string }) {
  return (
    <Link href={href} className="carte block p-4 transition hover:ring-2 hover:ring-accent/30">
      <p className="text-sm text-texte-2">{titre}</p>
      <p className={`font-titre text-3xl font-bold tabular-nums ${ton ?? ""}`}>{valeur}</p>
      <p className="text-xs text-texte-3">{detail}</p>
    </Link>
  );
}
