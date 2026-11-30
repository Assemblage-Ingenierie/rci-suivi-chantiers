"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { LIBELLES_ROLES, type RoleUtilisateur } from "@/lib/constants";
import { ORDRE_PROFILS } from "@/lib/profils";
import { genererPin } from "./NouveauCompteCstc";

export type CompteEditable = {
  id: string;
  nom: string;
  telephone: string;
  role: RoleUtilisateur;
  lot_moe_id: number | null;
  sites: number;
};

/**
 * Modification d'un compte : nom, téléphone, profil et lot MOE ; nouveau code
 * PIN pour un CSTC. La base vérifie que seul l'admin change le profil ou le lot.
 */
export function EditionCompte({ compte, fermer }: { compte: CompteEditable; fermer: () => void }) {
  const router = useRouter();
  const [nom, setNom] = useState(compte.nom);
  const [telephone, setTelephone] = useState(compte.telephone);
  const [role, setRole] = useState<RoleUtilisateur>(compte.role);
  const [lotMoe, setLotMoe] = useState(compte.lot_moe_id ? String(compte.lot_moe_id) : "");
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [nouveauPin, setNouveauPin] = useState<string | null>(null);

  const avecLot = role === "moe_chef" || role === "moe_controleur";
  const changeDeProfil = role !== compte.role;

  async function enregistrer() {
    if (role === "moe_chef" && !lotMoe) return setMessage("Erreur : un chef de mission doit avoir un lot MOE.");
    setEnvoi(true);
    setMessage(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("chantierci_profiles")
      .update({ nom_complet: nom.trim(), telephone: telephone.trim(), role, lot_moe_id: avecLot && lotMoe ? Number(lotMoe) : null })
      .eq("id", compte.id);
    // Changement de profil : les anciennes affectations de sites ne valent plus.
    if (!error && changeDeProfil && compte.sites) await supabase.from("chantierci_affectations").delete().eq("profile_id", compte.id);
    setEnvoi(false);
    if (error) return setMessage(`Erreur : ${error.message}`);
    router.refresh();
    fermer();
  }

  async function changerPin() {
    const pin = genererPin();
    setEnvoi(true);
    setMessage(null);
    const { error } = await createClient().rpc("chantierci_admin_pin_cstc", { p_profil: compte.id, p_pin: pin });
    setEnvoi(false);
    if (error) setMessage(`Erreur : ${error.message}`);
    else setNouveauPin(pin);
  }

  return (
    <div className="space-y-3 bg-surface-2 p-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label>
          <span className="etiquette">Nom</span>
          <input value={nom} onChange={(e) => setNom(e.target.value)} className="champ py-1.5" />
        </label>
        <label>
          <span className="etiquette">Téléphone</span>
          <input value={telephone} onChange={(e) => setTelephone(e.target.value)} className="champ py-1.5" />
        </label>
        <label>
          <span className="etiquette">Profil</span>
          <select value={role} onChange={(e) => setRole(e.target.value as RoleUtilisateur)} className="champ py-1.5" disabled={compte.role === "cstc"}>
            {ORDRE_PROFILS.filter((r) => r !== "cstc" || compte.role === "cstc").map((r) => (
              <option key={r} value={r}>
                {LIBELLES_ROLES[r]}
              </option>
            ))}
          </select>
        </label>
        {avecLot && (
          <label>
            <span className="etiquette">Lot MOE {role === "moe_chef" ? "(obligatoire)" : "(information)"}</span>
            <select value={lotMoe} onChange={(e) => setLotMoe(e.target.value)} className="champ py-1.5">
              <option value="">—</option>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  Lot MOE {n}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {changeDeProfil && compte.sites > 0 && (
        <p className="text-xs text-alerte">Changer de profil retire ses {compte.sites} site(s) affecté(s).</p>
      )}
      {compte.role === "cstc" && (
        <p className="text-xs text-texte-2">Un compte CSTC garde son profil (connexion par identifiant et code PIN).</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={enregistrer} disabled={envoi} className="bouton-principal inline-flex items-center gap-1.5 py-1.5">
          {envoi && <Loader2 className="h-4 w-4 animate-spin" />} Enregistrer
        </button>
        <button type="button" onClick={fermer} className="bouton-secondaire py-1.5">
          Annuler
        </button>
        {compte.role === "cstc" && (
          <button type="button" onClick={changerPin} disabled={envoi} className="bouton-secondaire inline-flex items-center gap-1.5 py-1.5">
            <KeyRound className="h-4 w-4" /> Nouveau code PIN
          </button>
        )}
        {nouveauPin && (
          <span className="rounded-champ bg-succes-clair px-2 py-1 font-mono text-sm text-succes">
            Nouveau code PIN : <strong>{nouveauPin}</strong> (à transmettre, il ne sera plus affiché)
          </span>
        )}
        {message && <span className="text-sm font-semibold text-danger">{message}</span>}
      </div>
    </div>
  );
}
