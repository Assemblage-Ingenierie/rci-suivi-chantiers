import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Retour du lien « Choisir un nouveau mot de passe » reçu par e-mail.
 *
 * - Modèle d'e-mail du projet (supabase/emails/reinitialisation.html) :
 *   ?token_hash=…&type=recovery, valable sur n'importe quel appareil.
 * - Modèle par défaut de Supabase : ?code=… (PKCE), valable seulement dans le
 *   navigateur qui a fait la demande.
 *
 * Le lien ouvre une session, puis mène à la page du nouveau mot de passe.
 * Lien expiré ou déjà utilisé : retour sur « Mot de passe oublié » avec un message.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  const supabase = createClient();
  let ok = false;
  if (tokenHash && type === "recovery") {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  const url = request.nextUrl.clone();
  url.search = "";
  if (ok) {
    url.pathname = "/nouveau-mot-de-passe";
  } else {
    url.pathname = "/mot-de-passe-oublie";
    url.searchParams.set("lien", "invalide");
  }
  return NextResponse.redirect(url);
}
