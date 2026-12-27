import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { panelRequiresLogin, supabaseConfig } from "@/lib/supabase/config";

/**
 * Panel tylko dla zalogowanych (testy zamknięte): bez ważnej sesji /app/* przekierowuje na /logowanie?dalej=…
 * Sesję sprawdza getClaims (podpis tokenu, nie tylko obecność ciasteczka) i przy okazji odświeża ciasteczka.
 * To kontrola „optymistyczna” — dane i tak chroni RLS, a trasy AI sprawdzają uprawnienia osobno.
 * Wyjątek: strona zaproszenia trenera (/app/zaproszenie/[token]) — osoba zaproszona może jeszcze nie mieć konta
 * i zakłada je na tej stronie (strona sama sprawdza flagę zaproszeń i zwraca 404, gdy jest wyłączona).
 */
export async function proxy(request: NextRequest) {
  const project = supabaseConfig();
  if (!project || !panelRequiresLogin()) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(project.url, project.anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  const signedIn = await supabase.auth.getClaims().then(
    ({ data }) => Boolean(data?.claims?.sub),
    () => false,
  );
  if (signedIn || isInvitePage(request.nextUrl.pathname)) return response;

  const login = new URL("/logowanie", request.url);
  login.searchParams.set("dalej", request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

/** /app/zaproszenie/<token> (jeden segment) — dostępna bez logowania. */
export const isInvitePage = (pathname: string): boolean => /^\/app\/zaproszenie\/[^/]+\/?$/.test(pathname);

export const config = {
  matcher: ["/app", "/app/:path*"],
};
