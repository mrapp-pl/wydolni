import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Database, WydolniClient } from "@wydolni/data/supabase";
import { supabaseConfig } from "./config";

/**
 * Klient Supabase na serwerze (akcje serwera, route handlery) z sesją z ciasteczek żądania.
 * Null bez konfiguracji. Klucz anon — uprawnienia jak zalogowany użytkownik (RLS), nigdy service_role.
 */
export async function serverClient(): Promise<WydolniClient | null> {
  const config = supabaseConfig();
  if (!config) return null;
  const cookieStore = await cookies();
  return createServerClient<Database>(config.url, config.anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Wywołanie z komponentu serwerowego (bez prawa zapisu ciasteczek) — sesję odświeży przeglądarka.
        }
      },
    },
  });
}
