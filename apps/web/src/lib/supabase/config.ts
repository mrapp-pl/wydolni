// Konfiguracja kont (fail-closed). Bez adresu i klucza Supabase aplikacja działa w trybie lokalnym, a ekrany
// logowania pokazują „Konta wkrótce”. Zmienne NEXT_PUBLIC_* są wpisywane do kodu przy budowaniu (jednakowe
// na serwerze i w przeglądarce); REGISTRATION_ENABLED czyta tylko serwer.

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

/** Adres i klucz publiczny (anon / publishable) projektu albo null = konta wyłączone. */
export function supabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return url && anonKey ? { url, anonKey } : null;
}

export const accountsEnabled = () => supabaseConfig() !== null;

/** Logowanie Apple/Google — osobne flagi, domyślnie wyłączone (wymaga konfiguracji dostawcy w Supabase). */
export function oauthProviders(): ("apple" | "google")[] {
  const on = (value: string | undefined) => value?.trim() === "true";
  return [
    ...(on(process.env.NEXT_PUBLIC_AUTH_APPLE_ENABLED) ? (["apple"] as const) : []),
    ...(on(process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED) ? (["google"] as const) : []),
  ];
}

/**
 * Panel (/app) tylko dla zalogowanych? Tak, gdy działają konta — fail-closed: tryb bez konta (dane w przeglądarce)
 * wraca tylko po jawnym NEXT_PUBLIC_LOCAL_MODE=true (decyzja właściciela). Bez Supabase panel działa lokalnie.
 */
export function panelRequiresLogin(): boolean {
  return accountsEnabled() && process.env.NEXT_PUBLIC_LOCAL_MODE?.trim() !== "true";
}

/** Rejestracja otwarta? Tylko serwer; domyślnie zamknięta (decyzja właściciela). */
export function registrationEnabled(): boolean {
  return accountsEnabled() && process.env.REGISTRATION_ENABLED?.trim() === "true";
}

/**
 * Zaproszenia trener ↔ podopieczny (karta „Trener” w Ustawieniach, „Zaproś podopiecznego” w panelu trenera
 * i /app/zaproszenie/[token] z zakładaniem konta z zaproszenia). Fail-closed: tylko z kontami i jawnym
 * NEXT_PUBLIC_COACH_INVITES_ENABLED=true — włącza właściciel (decyzja 21.12.2026; teksty zgód 0.1-beta przed opinią
 * prawnika). Wyłączone: karty ukryte, strona przyjęcia = 404, akcja zakładania konta nic nie robi.
 */
export function coachInvitesEnabled(): boolean {
  return accountsEnabled() && process.env.NEXT_PUBLIC_COACH_INVITES_ENABLED?.trim() === "true";
}
