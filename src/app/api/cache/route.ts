import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { getUtilisateurEtProfil } from "@/lib/auth";
import { TAGS_CACHE, type TagCache } from "@/lib/cache";

/**
 * Vide le cache serveur après une modification de l'admin (paramètres, lots,
 * sites), pour que tout le monde voie aussitôt les nouvelles valeurs.
 * Corps : { "tags": ["referentiel", "chantiers"] }. Réservé à l'admin.
 */
export async function POST(request: NextRequest) {
  const { profil } = await getUtilisateurEtProfil();
  if (profil?.role !== "admin" || profil.statut_compte !== "actif")
    return NextResponse.json({ erreur: "Réservé à l'administrateur" }, { status: 403 });
  const corps = (await request.json().catch(() => ({}))) as { tags?: unknown };
  const valides = Object.values(TAGS_CACHE) as string[];
  const tags = (Array.isArray(corps.tags) ? corps.tags : valides).filter((t): t is TagCache => valides.includes(String(t)));
  for (const t of tags) revalidateTag(t);
  return NextResponse.json({ vides: tags });
}
