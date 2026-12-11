"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { KeyRound, Pencil, Search } from "lucide-react";
import { LIBELLES_ROLES, type RoleUtilisateur } from "@/lib/constants";
import { ORDRE_PROFILS } from "@/lib/profils";
import { ActionsCompte } from "./ActionsCompte";
import { EditionCompte } from "./EditionCompte";
import { NouveauPinCstc } from "./NouveauPinCstc";

export type CompteAdmin = {
  id: string;
  nom: string;
  connexion: string;
  telephone: string;
  role: RoleUtilisateur;
  statut: string;
  lot_moe_id: number | null;
  /** Nombre de sites affectés (CSTC, contrôleurs MOE, stagiaires UG). */
  sites: number;
};

const STATUTS = [
  { cle: "", libelle: "Tous" },
  { cle: "en_attente", libelle: "En attente" },
  { cle: "actif", libelle: "Actifs" },
  { cle: "suspendu", libelle: "Suspendus" },
];
const AVEC_AFFECTATIONS: RoleUtilisateur[] = ["cstc", "moe_controleur", "ug_stagiaire"];

/** Comptes : filtres par profil, statut et recherche ; comptes en attente en premier. */
export function ListeComptes({ comptes, moi }: { comptes: CompteAdmin[]; moi: string }) {
  const [role, setRole] = useState<RoleUtilisateur | "">("");
  const [statut, setStatut] = useState("");
  const [recherche, setRecherche] = useState("");
  const [edite, setEdite] = useState<string | null>(null);
  const [pinPour, setPinPour] = useState<string | null>(null);
  const refPin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (pinPour) refPin.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [pinPour]);

  const parRole = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of comptes) m.set(c.role, (m.get(c.role) ?? 0) + 1);
    return m;
  }, [comptes]);

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    const ordre = (s: string) => (s === "en_attente" ? 0 : s === "actif" ? 1 : 2);
    return comptes
      .filter((c) => (!role || c.role === role) && (!statut || c.statut === statut) && (!q || `${c.nom} ${c.connexion}`.toLowerCase().includes(q)))
      .sort((a, b) => ordre(a.statut) - ordre(b.statut) || (a.nom || a.connexion).localeCompare(b.nom || b.connexion, "fr"));
  }, [comptes, role, statut, recherche]);

  const comptePin = pinPour ? comptes.find((c) => c.id === pinPour) : undefined;

  return (
    <div className="space-y-3">
      <div className="carte flex flex-wrap items-end gap-3 p-3">
        <div>
          <p className="etiquette">Profil</p>
          <div className="flex flex-wrap gap-1.5">
            {(["", ...ORDRE_PROFILS] as (RoleUtilisateur | "")[]).map((r) => (
              <button
                key={r || "tous"}
                type="button"
                onClick={() => setRole(r)}
                className={`rounded-full px-3 py-1 text-sm ring-1 ${role === r ? "bg-accent text-sur-accent ring-accent" : "bg-surface ring-bordure hover:bg-surface-2"}`}
              >
                {r ? LIBELLES_ROLES[r] : "Tous"} <span className="opacity-70">({r ? (parRole.get(r) ?? 0) : comptes.length})</span>
              </button>
            ))}
          </div>
        </div>
        <label>
          <span className="etiquette">Statut</span>
          <select value={statut} onChange={(e) => setStatut(e.target.value)} className="champ w-auto py-1.5">
            {STATUTS.map((s) => (
              <option key={s.cle} value={s.cle}>
                {s.libelle}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-[14rem] flex-1">
          <span className="etiquette">Recherche</span>
          <span className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-texte-3" />
            <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom, email, identifiant…" className="champ py-1.5 pl-9" />
          </span>
        </label>
      </div>

      {comptePin && (
        <div ref={refPin} className="carte overflow-hidden">
          <NouveauPinCstc key={comptePin.id} compte={comptePin} fermer={() => setPinPour(null)} />
        </div>
      )}

      <div className="carte overflow-x-auto">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead className="border-b border-bordure bg-surface-2 text-xs uppercase tracking-wide text-texte-2">
            <tr>
              <th className="px-3 py-2">Nom</th>
              <th className="px-3 py-2">Connexion</th>
              <th className="px-3 py-2">Profil</th>
              <th className="px-3 py-2">Périmètre</th>
              <th className="px-3 py-2">Statut</th>
              <th className="px-3 py-2">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-bordure">
            {liste.map((c) => (
              <Fragment key={c.id}>
              <tr className={c.statut === "en_attente" ? "bg-alerte-clair/40" : ""}>
                <td className="px-3 py-2 font-semibold">{c.nom || "—"}</td>
                <td className="px-3 py-2">{c.connexion}</td>
                <td className="px-3 py-2">{LIBELLES_ROLES[c.role]}</td>
                <td className="px-3 py-2 text-texte-2">
                  {c.role === "moe_chef"
                    ? c.lot_moe_id
                      ? `Lot MOE ${c.lot_moe_id}`
                      : <span className="text-alerte">lot MOE à définir</span>
                    : AVEC_AFFECTATIONS.includes(c.role)
                      ? c.sites
                        ? `${c.sites} site${c.sites > 1 ? "s" : ""}`
                        : <span className="text-alerte">aucun site affecté</span>
                      : "Tous les sites"}
                </td>
                <td className="px-3 py-2">
                  <span
                    className={`whitespace-nowrap rounded-champ px-2 py-0.5 text-xs font-semibold ${
                      c.statut === "actif" ? "bg-succes-clair text-succes" : c.statut === "en_attente" ? "bg-alerte-clair text-alerte" : "bg-danger-clair text-danger"
                    }`}
                  >
                    {c.statut === "actif" ? "Actif" : c.statut === "en_attente" ? "En attente" : "Suspendu"}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <span className="inline-flex items-center gap-1.5">
                    <ActionsCompte id={c.id} statut={c.statut} estMoi={c.id === moi} />
                    {c.id !== moi && (
                      <button
                        type="button"
                        onClick={() => {
                          setPinPour(null);
                          setEdite(edite === c.id ? null : c.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-champ px-2 py-0.5 text-xs font-semibold text-accent ring-1 ring-bordure hover:bg-surface-2"
                      >
                        <Pencil className="h-3 w-3" /> Modifier
                      </button>
                    )}
                    {c.role === "cstc" && (
                      <button
                        type="button"
                        onClick={() => {
                          setEdite(null);
                          setPinPour(pinPour === c.id ? null : c.id);
                        }}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-champ px-2 py-0.5 text-xs font-semibold text-accent ring-1 ring-bordure hover:bg-surface-2"
                      >
                        <KeyRound className="h-3 w-3" /> Nouveau PIN
                      </button>
                    )}
                  </span>
                </td>
              </tr>
              {edite === c.id && (
                <tr>
                  <td colSpan={6} className="p-0">
                    <EditionCompte compte={c} fermer={() => setEdite(null)} />
                  </td>
                </tr>
              )}
              </Fragment>
            ))}
            {liste.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-texte-2">
                  Aucun compte pour ces filtres.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
