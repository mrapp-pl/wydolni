import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import { AppState } from "react-native";
import { withReadTimeout } from "@wydolni/core/fetch-timeout";
import type { Database, WydolniClient } from "@wydolni/data/supabase";

// Konta (fail-closed): bez EXPO_PUBLIC_SUPABASE_URL i klucza aplikacja zostaje w trybie lokalnym, a ekrany
// logowania pokazują „Konta wkrótce”. Zmienne EXPO_PUBLIC_* Expo wpisuje do paczki przy budowaniu — tylko
// klucz publiczny (anon / publishable), nigdy service_role.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
const on = (value: string | undefined) => value?.trim() === "true";

export const accountsEnabled = Boolean(url && anonKey);

/** Rejestracja w aplikacji — domyślnie zamknięta; prawdziwą bramką jest wyłączona rejestracja w Supabase. */
export const registrationEnabled = accountsEnabled && on(process.env.EXPO_PUBLIC_REGISTRATION_ENABLED);

/** Logowanie Apple/Google — osobne flagi, domyślnie wyłączone. */
export const oauthProviders: ("apple" | "google")[] = accountsEnabled
  ? [
      ...(on(process.env.EXPO_PUBLIC_AUTH_APPLE_ENABLED) ? (["apple"] as const) : []),
      ...(on(process.env.EXPO_PUBLIC_AUTH_GOOGLE_ENABLED) ? (["google"] as const) : []),
    ]
  : [];

/** Klient Supabase (sesja w AsyncStorage, PKCE dla linków z e-maila) albo null, gdy konta są wyłączone. */
export const supabase: WydolniClient | null =
  url && anonKey
    ? createClient<Database>(url, anonKey, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          flowType: "pkce",
        },
        // Reads give up after 15 s (error state with retry instead of an endless spinner); writes are never cut.
        global: { fetch: withReadTimeout((input: URL | RequestInfo, init?: RequestInit) => fetch(input, init)) },
      })
    : null;

if (supabase) {
  // Odświeżanie tokenu tylko, gdy aplikacja jest na pierwszym planie (zalecenie Supabase dla RN).
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** Adres powrotu z e-maila / logowania zewnętrznego: wydolni://auth/callback (ekran app/auth/callback.tsx). */
export const authRedirect = (next?: string) => Linking.createURL("auth/callback", next ? { queryParams: { next } } : undefined);
