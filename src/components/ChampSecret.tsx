"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

/**
 * Champ mot de passe / code PIN avec un bouton œil pour afficher ou masquer
 * la saisie (utile sur téléphone pour vérifier ce qu'on a tapé).
 */
export function ChampSecret({ className = "", ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  const Icone = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <input {...props} type={visible ? "text" : "password"} className={`${className} pr-12`} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Masquer" : "Afficher"}
        aria-pressed={visible}
        title={visible ? "Masquer" : "Afficher"}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-champ text-texte-2 hover:text-texte focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Icone className="h-5 w-5" />
      </button>
    </div>
  );
}
