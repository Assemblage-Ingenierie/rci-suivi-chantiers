import Link from "next/link";
import { CircleAlert, CircleCheck } from "lucide-react";
import { MARQUE } from "@/theme/marque";
import { FormulaireConnexion } from "./FormulaireConnexion";

export const metadata = { title: `Connexion — ${MARQUE.titreNavigateur}` };

/**
 * Connexion. Le lien de confirmation envoyé à l'inscription ramène ici :
 * ?confirme=1 si l'adresse est confirmée, ?error=…&error_code=… sinon
 * (lien expiré ou déjà utilisé).
 */
export default function PageConnexion({
  searchParams,
}: {
  searchParams: { confirme?: string; error?: string; error_code?: string };
}) {
  const confirme = searchParams.confirme === "1" && !searchParams.error;
  const lienInvalide = !!searchParams.error;
  return (
    <div>
      <h1 className="mb-5 text-xl font-bold">Connexion</h1>
      {confirme && (
        <p className="mb-4 flex items-start gap-2 rounded-champ bg-succes/10 p-3 text-sm text-succes" role="status">
          <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Adresse e-mail confirmée. Connectez-vous ci-dessous avec votre e-mail et votre mot de passe ; votre accès sera
            ensuite validé par l&apos;administrateur.
          </span>
        </p>
      )}
      {lienInvalide && (
        <p className="mb-4 flex items-start gap-2 rounded-champ bg-alerte/10 p-3 text-sm text-alerte" role="alert">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {searchParams.error_code === "otp_expired"
              ? "Ce lien de confirmation a expiré ou a déjà été utilisé."
              : "Ce lien de confirmation n'est pas valable."}{" "}
            Essayez de vous connecter : si l&apos;adresse est déjà confirmée, cela fonctionnera. Sinon, refaites une
            demande d&apos;accès pour recevoir un nouveau lien.
          </span>
        </p>
      )}
      <FormulaireConnexion modeInitial={confirme ? "email" : undefined} />
      <p className="mt-6 text-center text-sm text-texte-2">
        MOE ou UG sans compte ?{" "}
        <Link href="/inscription" className="font-semibold text-accent hover:underline">
          Demander un accès
        </Link>
      </p>
    </div>
  );
}
