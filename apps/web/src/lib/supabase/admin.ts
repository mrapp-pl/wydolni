import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database, WydolniClient } from "@wydolni/data/supabase";
import { supabaseConfig } from "./config";

/**
 * Klient z kluczem serwisowym (omija RLS) — JEDYNE miejsce w aplikacji web, które czyta SUPABASE_SERVICE_ROLE_KEY
 * (zapadka w packages/db/test/code-guards.test.ts). Tylko serwer (`server-only`), tylko do wysłania e-maila z kontem
 * z zaproszenia trenera (`/app/zaproszenie/[token]`, decyzja właściciela 21.12.2026; konto powstaje dopiero po
 * kliknięciu linku — bez hasła i bez potwierdzania adresu przez serwer). Bez klucza: null (fail-closed).
 * Bez sesji w pamięci i bez odświeżania tokenów; nic z tego klienta nie trafia do przeglądarki ani do logów.
 */
export function adminClient(): WydolniClient | null {
  const config = supabaseConfig();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!config || !key) return null;
  return createClient<Database>(config.url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
