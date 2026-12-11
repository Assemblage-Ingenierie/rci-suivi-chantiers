import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Routes accessibles sans session (une session renvoie vers l'accueil). */
const ROUTES_PUBLIQUES = ["/connexion", "/inscription", "/mot-de-passe-oublie"];
/** Routes accessibles avec ou sans session : retour des liens reçus par e-mail. */
const ROUTES_LIBRES = ["/auth/"];

/**
 * Rafraîchit la session Supabase (pattern officiel @supabase/ssr) et applique
 * les redirections d'authentification de base. Les contrôles de rôle et de
 * statut de compte sont faits dans les layouts serveur.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANT : ne rien insérer entre createServerClient et getClaims().
  // getClaims() rafraîchit la session si besoin puis vérifie la signature du
  // jeton localement (clés de signature asymétriques du projet) : pas d'appel
  // au serveur d'authentification à chaque page, contrairement à getUser().
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub ? data.claims : null;

  if (ROUTES_LIBRES.some((p) => request.nextUrl.pathname.startsWith(p))) return supabaseResponse;

  const cheminPublic = ROUTES_PUBLIQUES.some((p) =>
    request.nextUrl.pathname.startsWith(p)
  );

  if (!user && !cheminPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (user && cheminPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
