"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, Loader2, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { genererPin } from "./NouveauCompteCstc";

/**
 * Nouveau code PIN d'un CSTC qui a perdu le sien : confirmation (l'ancien PIN
 * cesse de fonctionner), puis affichage unique de l'identifiant et du PIN,
 * avec un message prêt à copier pour SMS ou WhatsApp.
 */
export function NouveauPinCstc({
  compte,
  fermer,
}: {
  compte: { id: string; nom: string; connexion: string; telephone: string };
  fermer: () => void;
}) {
  const [pin, setPin] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [copie, setCopie] = useState(false);

  async function generer() {
    const nouveau = genererPin();
    setEnvoi(true);
    setErreur(null);
    const { error } = await createClient().rpc("chantierci_admin_pin_cstc", { p_profil: compte.id, p_pin: nouveau });
    setEnvoi(false);
    if (error) setErreur(error.message);
    else setPin(nouveau);
  }

  async function copier() {
    if (!pin) return;
    const message = [
      "PATEB — Suivi des chantiers",
      `Identifiant : ${compte.connexion}`,
      `Nouveau code PIN : ${pin}`,
      `Connexion : ${window.location.origin}/connexion (onglet CSTC)`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(message);
      setCopie(true);
      setTimeout(() => setCopie(false), 2500);
    } catch {
      setErreur("Copie impossible : recopiez l'identifiant et le PIN à la main.");
    }
  }

  const qui = compte.nom ? `${compte.nom} (${compte.connexion})` : compte.connexion;

  if (!pin)
    return (
      <div className="flex flex-wrap items-center gap-2 bg-surface-2 p-3 text-sm">
        <KeyRound className="h-4 w-4 shrink-0 text-accent" />
        <span>
          Donner un nouveau code PIN à <strong>{qui}</strong> ? Son ancien code PIN ne fonctionnera plus.
        </span>
        <span className="ml-auto inline-flex gap-2">
          <button type="button" onClick={generer} disabled={envoi} className="bouton-principal inline-flex items-center gap-1.5 py-1.5">
            {envoi && <Loader2 className="h-4 w-4 animate-spin" />} Générer le nouveau PIN
          </button>
          <button type="button" onClick={fermer} className="bouton-secondaire py-1.5">
            Annuler
          </button>
        </span>
        {erreur && <p className="basis-full font-semibold text-danger">{erreur}</p>}
      </div>
    );

  return (
    <div className="space-y-3 bg-succes-clair/60 p-3 text-sm" role="status">
      <p className="font-semibold text-succes">Nouveau code PIN enregistré. À transmettre à {qui} :</p>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
        <p>
          <span className="block text-xs text-texte-2">Identifiant</span>
          <span className="font-mono text-base font-semibold">{compte.connexion}</span>
        </p>
        <p>
          <span className="block text-xs text-texte-2">Code PIN</span>
          <span className="font-mono text-2xl font-bold tracking-[0.3em]">{pin}</span>
        </p>
        {compte.telephone && (
          <a href={`tel:${compte.telephone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline">
            <Phone className="h-4 w-4" /> {compte.telephone}
          </a>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={copier} className="bouton-principal inline-flex items-center gap-1.5 py-1.5">
          {copie ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copie ? "Message copié" : "Copier le message à envoyer"}
        </button>
        <button type="button" onClick={fermer} className="bouton-secondaire py-1.5">
          Fermer
        </button>
        <span className="text-xs text-texte-2">Ce code PIN ne sera plus affiché après fermeture.</span>
      </div>
      {erreur && <p className="font-semibold text-danger">{erreur}</p>}
    </div>
  );
}
