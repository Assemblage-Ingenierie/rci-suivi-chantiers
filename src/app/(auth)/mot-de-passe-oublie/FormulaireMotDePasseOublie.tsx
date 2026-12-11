"use client";

import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function messageErreurFr(message: string): string {
  const attente = message.match(/after (\d+) seconds?/);
  if (attente) return `Un lien vient déjà d'être demandé. Réessayez dans ${attente[1]} secondes.`;
  if (message.toLowerCase().includes("rate limit"))
    return "Trop de demandes en peu de temps. Réessayez dans quelques minutes.";
  if (message.toLowerCase().includes("fetch")) return "Pas de connexion internet.";
  return "Envoi impossible : " + message;
}

export function FormulaireMotDePasseOublie() {
  const [email, setEmail] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [envoye, setEnvoye] = useState(false);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    const adresse = email.trim();
    if (!adresse.includes("@")) return setErreur("Saisissez une adresse e-mail valide.");
    setEnCours(true);
    const { error } = await createClient().auth.resetPasswordForEmail(adresse, {
      // Adresse à autoriser dans Supabase : Authentication → URL Configuration → Redirect URLs.
      redirectTo: `${window.location.origin}/auth/reinitialisation`,
    });
    setEnCours(false);
    if (error) return setErreur(messageErreurFr(error.message));
    setEnvoye(true);
  }

  if (envoye)
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center" role="status">
        <MailCheck className="h-10 w-10 text-succes" />
        <p className="font-medium">Vérifiez votre boîte mail</p>
        <p className="text-sm text-texte-2">
          Si un compte existe pour <strong>{email.trim()}</strong>, un lien pour choisir un nouveau mot de passe vient
          de lui être envoyé. Pensez à regarder dans les courriers indésirables.
        </p>
      </div>
    );

  return (
    <form onSubmit={envoyer} className="space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="etiquette">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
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
        Recevoir le lien
      </button>
    </form>
  );
}
