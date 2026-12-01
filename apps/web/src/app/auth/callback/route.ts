import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { safeRedirectPath } from "@wydolni/core/account";
import { serverClient } from "@/lib/supabase/server";

const OTP_TYPES: readonly EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Powrót z linku w e-mailu (potwierdzenie konta, logowanie linkiem, reset hasła) i z logowania Apple/Google.
 * Obsługuje oba formaty: `?code=` (PKCE, ta sama przeglądarka) i `?token_hash=&type=` (szablony e-maili z
 * docs/sesje/2026-11-02-f2-auth.md — działa także w innej przeglądarce). Sesja trafia do ciasteczek.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeRedirectPath(url.searchParams.get("next"));
  const fail = NextResponse.redirect(new URL("/logowanie?blad=link", url.origin));
  const supabase = await serverClient();
  if (!supabase) return NextResponse.redirect(new URL("/logowanie", url.origin));

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return fail;
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) return fail;
  } else {
    return fail;
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
