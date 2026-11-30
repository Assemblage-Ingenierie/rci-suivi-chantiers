/**
 * Droits de chaque profil, pour l'affichage (Administration → Droits par profil).
 *
 * Les onglets et les formulaires saisissables sont LUS dans le code qui les
 * applique (navigation.ts, droits.ts) ; le reste décrit les règles de la base
 * (RLS : sites_accessibles, chantierci_visites_select, peut_modifier_visite).
 * Toute évolution de ces règles SQL doit être reportée ici.
 */
import type { RoleUtilisateur } from "@/lib/constants";
import type { SourceFormulaire } from "@/lib/formulaires/types";
import { sourcesSaisissables } from "@/lib/formulaires/droits";
import { itemsParRole } from "@/components/navigation";

export type DroitsProfil = {
  role: RoleUtilisateur;
  /** Interface : terrain (téléphone, une seule page) ou bureau (barre latérale). */
  interfaceType: "terrain" | "bureau";
  /** Qui crée le compte. */
  creation: string;
  /** Sites visibles. */
  perimetre: string;
  /** Les sites viennent-ils d'affectations (cochées par l'admin) ? */
  affectations: boolean;
  /** Formulaires remplis (lu dans droits.ts). */
  saisit: SourceFormulaire[];
  /** Formulaires consultés (règle de la base). */
  consulte: SourceFormulaire[];
  /** Formulaires modifiables. */
  modifie: string;
  /** Onglets du menu (lu dans navigation.ts). */
  onglets: string[];
};

const INFOS: Record<RoleUtilisateur, Omit<DroitsProfil, "role" | "saisit" | "onglets">> = {
  cstc: {
    interfaceType: "terrain",
    creation: "Créé par l'admin : identifiant + code PIN",
    perimetre: "Un seul site",
    affectations: true,
    consulte: ["cstc"],
    modifie: "Ses signalements, pendant 3 jours",
  },
  moe_controleur: {
    interfaceType: "terrain",
    creation: "Demande d'accès, validée par l'admin",
    perimetre: "Ses sites affectés",
    affectations: true,
    consulte: ["moe"],
    modifie: "Ses rapports",
  },
  moe_chef: {
    interfaceType: "terrain",
    creation: "Demande d'accès, validée par l'admin",
    perimetre: "Tous les sites de son lot MOE",
    affectations: false,
    consulte: ["moe"],
    modifie: "Les rapports MOE de son lot",
  },
  ug_stagiaire: {
    interfaceType: "terrain",
    creation: "Demande d'accès, validée par l'admin",
    perimetre: "Ses sites affectés",
    affectations: true,
    consulte: ["ug"],
    modifie: "Ses fiches",
  },
  ug: {
    interfaceType: "bureau",
    creation: "Demande d'accès, validée par l'admin",
    perimetre: "Les 387 sites",
    affectations: false,
    consulte: ["moe", "cstc", "ug"],
    modifie: "Ses fiches",
  },
  admin: {
    interfaceType: "bureau",
    creation: "Attribué par un administrateur",
    perimetre: "Les 387 sites",
    affectations: false,
    consulte: ["moe", "cstc", "ug"],
    modifie: "Tous les formulaires",
  },
};

/** Ordre d'affichage : profils de terrain, puis de bureau. */
export const ORDRE_PROFILS: RoleUtilisateur[] = ["cstc", "moe_controleur", "moe_chef", "ug_stagiaire", "ug", "admin"];

export const droitsProfil = (role: RoleUtilisateur): DroitsProfil => ({
  role,
  ...INFOS[role],
  saisit: sourcesSaisissables(role),
  onglets: itemsParRole(role).map((i) => i.libelle),
});
