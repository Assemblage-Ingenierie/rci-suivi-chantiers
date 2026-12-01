/**
 * Documentation du projet : CCTP et plans types (onglet Documentation), plans
 * de masse des sites (onglet Photos et Documentation).
 *
 * Les fichiers sont dans le bucket privé `chantierci-documents` et servis par
 * la route /documents/<chemin>, qui vérifie le profil puis redirige vers une
 * adresse signée. Classement établi d'après le contenu de chaque plan (titre,
 * cartouche, dessins), pas d'après le nom du fichier d'origine.
 */
import type { RoleUtilisateur } from "@/lib/constants";
import plansMasse from "./documentation/plans-masse.json";

export const BUCKET_DOCUMENTS = "chantierci-documents";

/** Profils qui ont accès à la documentation (tous sauf le CSTC) — même règle que le bucket. */
export const PROFILS_DOCUMENTATION: RoleUtilisateur[] = ["moe_controleur", "moe_chef", "ug_stagiaire", "ug", "admin"];

export type Document = {
  /** Nom du fichier dans documentation/ (sans extension ; .pdf et vignette .jpg). */
  fichier: string;
  titre: string;
  description: string;
  /** Numéro du plan dans le cartouche, s'il y en a un. */
  numero?: string;
  /** Pièce graphique d'origine (dossier DAO). */
  version: string;
};

export type CategorieDocuments = { cle: string; titre: string; description: string; documents: Document[] };

const JUIN = "Pièces graphiques, juin 2026";
const MAI = "Plans corrigés DCEP, mai 2026";

export const DOCUMENTATION: CategorieDocuments[] = [
  {
    cle: "pieces-ecrites",
    titre: "Pièces écrites",
    description: "Spécifications techniques des travaux.",
    documents: [
      {
        fichier: "cctp",
        titre: "CCTP — Cahier des clauses techniques",
        description:
          "Section VI du DAO (pages 165 à 201) : description des travaux, contrôle et supervision, mesures environnementales et sociales, puis descriptif technique par lot (terrassements, gros œuvre, serrurerie, plomberie, revêtements, menuiserie, faux plafond, peinture, charpente, couverture).",
        version: "DAO, version du 22 octobre 2026",
      },
    ],
  },
  {
    cle: "salle-de-classe",
    titre: "Salle de classe (bâtiment pré-primaire)",
    description: "Plans d'architecture, détails et ferraillage de la salle de classe et de sa cour.",
    documents: [
      {
        fichier: "sdc-a01-vue-en-plan-facades",
        numero: "A-01",
        titre: "Vue en plan et façades",
        description: "Salle de classe de 63,36 m², cour de récréation de 191 m², bloc de latrines ; façades principale et arrière.",
        version: JUIN,
      },
      {
        fichier: "sdc-a02-fondation-coupe-pignons",
        numero: "A-02",
        titre: "Plan de fondation, coupe et pignons",
        description: "Implantation des semelles (Se1, Se2) et raidisseurs, coupe A-A, pignons gauche et droit.",
        version: JUIN,
      },
      {
        fichier: "sdc-a03-amenagement-electricite",
        numero: "A-03",
        titre: "Plan d'aménagement et plan d'électricité",
        description: "Mobilier de la salle de classe et de la cour ; luminaires, interrupteurs et prises.",
        version: MAI,
      },
      {
        fichier: "sdc-detail-fondation",
        titre: "Détail de fondation (coupe A-A)",
        description: "Semelle filante sous murs 60 × 20, soubassement en agglos pleins, chaînage bas 15 × 15, dallage de 10 cm.",
        version: MAI,
      },
      {
        fichier: "sdc-detail-console",
        titre: "Détail de la console en béton armé",
        description: "Débord de toiture : poutre B.A. 50 × 15, poteau 28 × 18, pannes 6 × 11, tôle bac 7/10e.",
        version: MAI,
      },
      {
        fichier: "sdc-detail-pannes",
        titre: "Détail du recouvrement des pannes en bois",
        description: "Recouvrement des pannes 6 × 11 sur mur de refend ou ferme : L = 10 × h.",
        version: MAI,
      },
      {
        fichier: "sdc-detail-claustras",
        titre: "Détail des claustras (types I et II)",
        description: "Claustras 24 × 24 × 20 pour façades couvertes (type I) et non couvertes (type II).",
        version: MAI,
      },
      {
        fichier: "sdc-ferraillage-poutre-a1",
        titre: "Ferraillage de la poutre A1",
        description: "Poutre P1, section courante 15 × 50 : nomenclature des armatures (HA 400), coupes A-A à D-D.",
        version: MAI,
      },
      {
        fichier: "sdc-ferraillage-semelles-isolees",
        titre: "Ferraillage des semelles isolées Se2",
        description: "Semelles 80 × 80 × 20 sous poteaux P1 (15 × 25) et P2 (20 × 25).",
        version: MAI,
      },
      {
        fichier: "sdc-ferraillage-semelles-poteaux-chainages",
        titre: "Ferraillage des semelles, poteaux et chaînages",
        description: "Semelles SF0, SF1 et Se1, poteaux de galerie, raidisseurs, chaînages bas et hauts ; longueurs des barres d'attente.",
        version: MAI,
      },
    ],
  },
  {
    cle: "latrines",
    titre: "Latrines",
    description: "Blocs de 3 cabines, à eau ou sèches selon le site.",
    documents: [
      {
        fichier: "lat-a00-bloc-sanitaire-latrines-eau",
        numero: "A-00",
        titre: "Bloc sanitaire 3 cabines (latrines à eau)",
        description: "Vue en plan, coupe A-A, façades principale et arrière, plans d'électricité ; cabine PMR.",
        version: MAI,
      },
      {
        fichier: "lat-a02-latrines-seches",
        numero: "A-02",
        titre: "Latrines sèches 3 cabines",
        description: "Vue en plan, coupe A-A, pignon gauche, plan de toiture, détail de fixation de la charpente ; cabine PMR.",
        version: MAI,
      },
      {
        fichier: "lat-detail-fondation",
        titre: "Détail de fondation des latrines (coupe A-A)",
        description: "Semelle filante 60 × 20, soubassement en agglos pleins, chaînage bas 15 × 15, dallage de 12 cm.",
        version: MAI,
      },
      {
        fichier: "lat-ferraillage",
        titre: "Ferraillage des latrines",
        description: "Semelle filante SF1, semelle sous raidisseur Se1, raidisseurs, chaînages bas et haut.",
        version: MAI,
      },
      {
        fichier: "lat-detail-claustras",
        titre: "Détail des claustras des latrines (types I et II)",
        description: "Claustras pour surfaces couvertes (type I) et non couvertes (type II).",
        version: MAI,
      },
    ],
  },
  {
    cle: "assainissement",
    titre: "Assainissement",
    description: "Évacuations des latrines à eau et ouvrages d'assainissement autonome.",
    documents: [
      {
        fichier: "ass-plomberie-latrines-eau",
        titre: "Plan d'assainissement type — latrines à eau",
        description: "Plomberie sanitaire : regards, évacuations des eaux usées et des eaux vannes vers la fosse et le puits.",
        version: JUIN,
      },
      {
        fichier: "ass-fosse-septique-puits-filtrant",
        titre: "Fosse septique et puits filtrant",
        description: "Modèle type pour 30 usagers (ministère de la Construction) : fosse à deux compartiments et puits filtrant.",
        version: JUIN,
      },
    ],
  },
  {
    cle: "menuiseries-cloture",
    titre: "Menuiseries et clôture",
    description: "Éléments communs à la salle de classe, aux latrines et à la cour.",
    documents: [
      {
        fichier: "menuiseries-calepinage",
        titre: "Calepinage des portes et fenêtres",
        description: "Types de menuiseries (portes métalliques persiennées, porte KZ, porte isoplane), dimensions, matériaux, finitions et ferrage.",
        version: MAI,
      },
      {
        fichier: "cloture-details",
        titre: "Détails de la clôture",
        description: "Façade principale, calepinage du portillon d'entrée (120 × 142) et coupe A-A de la clôture.",
        version: MAI,
      },
    ],
  },
];

/** Plan de masse de chaque site : code du site → titre du plan (d'après le PDF). */
export const PLANS_MASSE: Record<string, string> = plansMasse;

export const cheminDocument = (fichier: string, ext: "pdf" | "jpg") => `/documents/documentation/${fichier}.${ext}`;
export const cheminPlanMasse = (code: string, ext: "pdf" | "jpg") => `/documents/plans-masse/${code}.${ext}`;

/** Chemins acceptés par la route /documents (évite de signer n'importe quel objet). */
export function cheminAutorise(chemin: string): boolean {
  const m = /^(documentation|plans-masse)\/([A-Za-z0-9-]+)\.(pdf|jpg)$/.exec(chemin);
  if (!m) return false;
  if (m[1] === "plans-masse") return m[2] in PLANS_MASSE;
  return DOCUMENTATION.some((c) => c.documents.some((d) => d.fichier === m[2]));
}

/** Nom du fichier enregistré quand l'utilisateur choisit « Télécharger ». */
export function nomTelechargement(chemin: string): string {
  const m = /^(documentation|plans-masse)\/([A-Za-z0-9-]+)\.(pdf|jpg)$/.exec(chemin);
  if (!m) return chemin.split("/").pop() ?? "document";
  const titre =
    m[1] === "plans-masse"
      ? `Plan de masse ${m[2]} - ${PLANS_MASSE[m[2]] ?? ""}`
      : (() => {
          const d = DOCUMENTATION.flatMap((c) => c.documents).find((x) => x.fichier === m[2]);
          return d ? `${d.numero ? `${d.numero} ` : ""}${d.titre}` : m[2];
        })();
  // Caractères interdits dans un nom de fichier (Windows) retirés.
  return `PATEB - ${titre}`.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim() + `.${m[3]}`;
}
