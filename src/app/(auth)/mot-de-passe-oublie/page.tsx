import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { MARQUE } from "@/theme/marque";
import { FormulaireMotDePasseOublie } from "./FormulaireMotDePasseOublie";

export const metadata = { title: `Mot de passe oublié — ${MARQUE.titreNavigateur}` };

/** Demande d'un lien pour choisir un nouveau mot de passe (MOE, UG, admin). */
export default function PageMotDePasseOublie({ searchParams }: { searchParams: { lien?: string } }) {
  return (
    <div>
      <h1 className="mb-2 text-xl font-bold">Mot de passe oublié</h1>
      {searchParams.lien === "invalide" && (
        <p className="mb-4 flex items-start gap-2 rounded-champ bg-alerte/10 p-3 text-sm text-alerte" role="alert">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau ci-dessous.</span>
        </p>
      )}
      <p className="mb-6 text-sm text-texte-2">
        Saisissez l&apos;adresse e-mail de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe.
        Les CSTC qui ont perdu leur code PIN doivent s&apos;adresser à l&apos;administrateur du projet.
      </p>
      <FormulaireMotDePasseOublie />
      <p className="mt-6 text-center text-sm text-texte-2">
        <Link href="/connexion" className="font-semibold text-accent hover:underline">
          Retour à la connexion
        </Link>
      </p>
    </div>
  );
}
