import { NextResponse, type NextRequest } from "next/server";
import { getUtilisateurEtProfil } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BUCKET_DOCUMENTS, cheminAutorise, nomTelechargement, PROFILS_DOCUMENTATION } from "@/lib/documentation";

/**
 * Sert un fichier de la documentation (CCTP, plans, plans de masse) :
 * vérifie le profil, puis redirige vers une adresse signée du bucket privé,
 * créée avec la session de l'utilisateur (les règles du bucket s'appliquent).
 * Utilisable en lien (PDF) comme en image (vignettes .jpg) ; ?telecharger=1
 * force l'enregistrement du fichier, sous un nom lisible.
 */
export async function GET(request: NextRequest, { params }: { params: { chemin: string[] } }) {
  const chemin = params.chemin.map(decodeURIComponent).join("/");
  if (!cheminAutorise(chemin)) return new NextResponse("Document introuvable.", { status: 404 });

  const { user, profil } = await getUtilisateurEtProfil();
  if (!user) return NextResponse.redirect(new URL("/connexion", request.url));
  if (!profil || profil.statut_compte !== "actif" || !PROFILS_DOCUMENTATION.includes(profil.role)) {
    return new NextResponse("Accès réservé aux profils MOE, UG et administrateur.", { status: 403 });
  }

  const telecharger = request.nextUrl.searchParams.has("telecharger");
  const { data, error } = await createClient()
    .storage.from(BUCKET_DOCUMENTS)
    .createSignedUrl(chemin, 3600, telecharger ? { download: nomTelechargement(chemin) } : undefined);
  if (error || !data?.signedUrl) return new NextResponse("Document pas encore disponible.", { status: 404 });

  const reponse = NextResponse.redirect(data.signedUrl, 302);
  // Jamais de redirection en cache : sur un appareil partagé, un autre compte (ex. CSTC)
  // réutiliserait sinon l'adresse signée obtenue par le compte précédent.
  reponse.headers.set("Cache-Control", "no-store");
  return reponse;
}
