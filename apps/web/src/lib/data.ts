"use client";

import { memoryStore, webStorage, type KeyValueStore } from "@wydolni/data";
import { withRemote } from "@wydolni/data/remote";
import { supabaseRemote } from "@wydolni/data/supabase";
import { queuedRemote } from "@wydolni/data/sync-queue";
import { browserClient } from "./supabase/client";

let store: KeyValueStore | null = null;

/**
 * Magazyn danych panelu. Tylko w komponentach klienckich; na serwerze zwraca magazyn w pamięci.
 * Bez kont (brak konfiguracji Supabase) — tryb lokalny (localStorage). Z kontami — po zalogowaniu kolekcje
 * czytają i zapisują Supabase, a wylogowany użytkownik dalej pracuje na danych z urządzenia.
 * Zapis bez połączenia trafia do kolejki w tej przeglądarce i idzie na konto, gdy sieć wróci (#2154).
 */
export function getStore(): KeyValueStore {
  if (store) return store;
  if (typeof window === "undefined") return (store = memoryStore());
  const client = browserClient();
  const device = webStorage(window.localStorage);
  const remote = client ? queuedRemote(supabaseRemote(client), device) : null;
  store = withRemote(device, remote);
  if (remote) {
    const flush = () => {
      void remote
        .active()
        .then((backend) => backend?.flush())
        .catch(() => undefined);
    };
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") flush();
    });
    flush();
  }
  return store;
}
