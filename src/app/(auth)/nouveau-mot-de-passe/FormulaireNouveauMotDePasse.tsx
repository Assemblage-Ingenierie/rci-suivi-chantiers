"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { ChampSecret } from "@/components/ChampSecret";
import { createClient } from "@/lib/supabase/client";

const LONGUEUR_MIN = 8;

function messageErreurFr(message: string): string {
  if (message.includes("should be different")) return "Choisissez un mot de passe différent de l'ancien.";
  if (message.includes("Password should be at least") || message.toLowerCase().includes("weak"))
    return "Mot de passe trop faible : allongez-le ou mélangez lettres, chiffres et symboles.";
  if (message.toLowerCase().includes("session")) return "Le lien a expiré. Refaites une demande depuis « Mot de passe oublié ».";
  if (message.toLowerCase().includes("fetch")) return "Pas de connexion internet.";
  return "Enregistrement impossible : " + message;
}

export function FormulaireNouveauMotDePasse() {
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    if (motDePasse.length < LONGUEUR_MIN)
      return setErreur(`Le mot de passe doit contenir au moins ${LONGUEUR_MIN} caractères.`);
    if (motDePasse !== confirmation) return setErreur("Les deux mots de passe ne sont pas identiques.");
    setEnCours(true);
    const { error } = await createClient().auth.updateUser({ password: motDePasse });
    if (error) {
      setErreur(messageErreurFr(error.message));
      setEnCours(false);
      return;
    }
    // Déjà connecté : rechargement complet vers l'accueil de son profil.
    window.location.assign("/");
  }

  return (
    <form onSubmit={enregistrer} className="space-y-4" noValidate>
      <div>
        <label htmlFor="motDePasse" className="etiquette">
          Nouveau mot de passe ({LONGUEUR_MIN} caractères minimum)
        </label>
        <ChampSecret
          id="motDePasse"
          required
          autoComplete="new-password"
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
          className="champ"
        />
      </div>
      <div>
        <label htmlFor="confirmation" className="etiquette">
          Confirmez le mot de passe
        </label>
        <ChampSecret
          id="confirmation"
          required
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          className="champ"
        />
      </div>
      {erreur && (
        <p className="message-erreur" role="alert">
          {erreur}
        </p>
      )}
      <button type="submit" disabled={enCours} className="bouton-principal w-full">
        {enCours && <Loader2 className="h-5 w-5 animate-spin" />}
        Enregistrer et me connecter
      </button>
    </form>
  );
}
