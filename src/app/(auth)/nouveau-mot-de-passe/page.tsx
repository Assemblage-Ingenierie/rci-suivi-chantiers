import { redirect } from "next/navigation";
import { getUtilisateurEtProfil } from "@/lib/auth";
import { MARQUE } from "@/theme/marque";
import { FormulaireNouveauMotDePasse } from "./FormulaireNouveauMotDePasse";

export const metadata = { title: `Nouveau mot de passe — ${MARQUE.titreNavigateur}` };

/**
 * Choix d'un nouveau mot de passe, après le lien reçu par e-mail
 * (/auth/reinitialisation ouvre la session). Sans session, le middleware
 * renvoie vers la connexion. Les CSTC (code PIN) passent par l'administrateur.
 */
export default async function PageNouveauMotDePasse() {
  const { user, profil } = await getUtilisateurEtProfil();
  if (!user) redirect("/connexion");
  if (profil?.role === "cstc") redirect("/");
  return (
    <div>
      <h1 className="mb-2 text-xl font-bold">Nouveau mot de passe</h1>
      <p className="mb-6 text-sm text-texte-2">
        Compte : <strong className="text-texte">{user.email}</strong>
      </p>
      <FormulaireNouveauMotDePasse />
    </div>
  );
}
