"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database, WydolniClient } from "@wydolni/data/supabase";
import { rememberClient, sharedClient } from "./client-state";
import { supabaseConfig } from "./config";

/**
 * Klient Supabase w przeglądarce (sesja w ciasteczkach, czytelna też dla serwera). Null bez konfiguracji
 * albo na serwerze — komponenty klienckie wołają go w efektach i obsłudze zdarzeń.
 */
export function browserClient(): WydolniClient | null {
  const existing = sharedClient();
  if (existing) return existing;
  const config = supabaseConfig();
  if (!config || typeof window === "undefined") return null;
  return rememberClient(createBrowserClient<Database>(config.url, config.anonKey));
}
