"use client";

import type { Database, WydolniClient } from "@wydolni/data/supabase";
import { rememberClient, sharedClient } from "./client-state";
import { supabaseConfig } from "./config";

/**
 * Klient Supabase doładowywany dopiero w efekcie albo przy wysłaniu formularza: SDK (ok. 70 KB gzip) nie
 * wchodzi do paczki początkowej stron logowania, więc nie opóźnia pierwszego wyświetlenia i interakcji.
 * Ten sam klient co `browserClient()` z `client.ts`. NIE importuj tu `client.ts` ani `@supabase/ssr` statycznie —
 * pilnuje tego test `lib/supabase/client-lazy.test.ts`.
 */
export async function loadBrowserClient(): Promise<WydolniClient | null> {
  const existing = sharedClient();
  if (existing) return existing;
  const config = supabaseConfig();
  if (!config || typeof window === "undefined") return null;
  const { createBrowserClient } = await import("@supabase/ssr");
  // Drugi wywołujący mógł zdążyć w czasie ładowania SDK.
  return sharedClient() ?? rememberClient(createBrowserClient<Database>(config.url, config.anonKey));
}
