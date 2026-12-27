"use client";

import { memoryStore, webStorage, type KeyValueStore } from "@wydolni/data/store";
import { withRemote } from "@wydolni/data/remote";
import { supabaseRemote } from "@wydolni/data/supabase";
import { browserClient } from "./supabase/client";

let store: KeyValueStore | null = null;

/**
 * Magazyn danych panelu. Tylko w komponentach klienckich; na serwerze zwraca magazyn w pamięci.
 * Bez kont (brak konfiguracji Supabase) — tryb lokalny (localStorage). Z kontami — po zalogowaniu kolekcje
 * czytają i zapisują Supabase, a wylogowany użytkownik dalej pracuje na danych z urządzenia.
 */
export function getStore(): KeyValueStore {
  if (store) return store;
  if (typeof window === "undefined") return (store = memoryStore());
  const client = browserClient();
  store = withRemote(webStorage(window.localStorage), client ? supabaseRemote(client) : null);
  return store;
}
