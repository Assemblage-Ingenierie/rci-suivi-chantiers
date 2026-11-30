"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/** Valider, suspendre ou réactiver un compte (admin ; la base vérifie le rôle). */
export function ActionsCompte({ id, statut, estMoi }: { id: string; statut: string; estMoi: boolean }) {
  const router = useRouter();
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  if (estMoi) return null;

  async function changer(nouveau: "actif" | "suspendu") {
    setEnvoi(true);
    setErreur(null);
    const { error } = await createClient().from("chantierci_profiles").update({ statut_compte: nouveau }).eq("id", id);
    setEnvoi(false);
    if (error) setErreur(error.message);
    else router.refresh();
  }

  const bouton = "rounded-champ px-2 py-0.5 text-xs font-semibold ring-1 disabled:opacity-50";
  return (
    <span className="inline-flex items-center gap-1.5">
      {envoi && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {statut !== "actif" && (
        <button type="button" disabled={envoi} onClick={() => changer("actif")} className={`${bouton} bg-succes-clair text-succes ring-succes/30`}>
          {statut === "en_attente" ? "Valider" : "Réactiver"}
        </button>
      )}
      {statut === "actif" && (
        <button type="button" disabled={envoi} onClick={() => changer("suspendu")} className={`${bouton} bg-surface text-texte-2 ring-bordure`}>
          Suspendre
        </button>
      )}
      {erreur && <span className="text-xs text-danger">{erreur}</span>}
    </span>
  );
}
