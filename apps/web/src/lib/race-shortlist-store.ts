"use client";

import { useCallback, useSyncExternalStore } from "react";
import { parseShortlist, serializeShortlist, toggleShortlist } from "@wydolni/core/race-shortlist";

// „Moje starty” (#598): tylko id startów w localStorage tej przeglądarki. Nic nie jest wysyłane.
// Gdy zapis jest zablokowany, lista działa do końca wizyty (w pamięci).

const KEY = "wydolni:myRaces";
const EMPTY: readonly string[] = [];

let cache: { raw: string | null; ids: readonly string[] } = { raw: null, ids: EMPTY };
let memory: readonly string[] | null = null;
const listeners = new Set<() => void>();

function read(): readonly string[] {
  if (memory) return memory;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cache.ids;
  }
  if (raw !== cache.raw) cache = { raw, ids: raw ? parseShortlist(raw) : EMPTY };
  return cache.ids;
}

function notify() {
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      memory = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Lista id zapisanych startów (puste po stronie serwera i przed hydratacją) oraz przełącznik. */
export function useMyRaces(): { ids: readonly string[]; toggle: (id: string) => void; replace: (ids: readonly string[]) => void } {
  const ids = useSyncExternalStore(subscribe, read, () => EMPTY);
  const toggle = useCallback((id: string) => {
    const next = toggleShortlist(read(), id);
    try {
      window.localStorage.setItem(KEY, serializeShortlist(next));
      memory = null;
    } catch {
      memory = next;
    }
    notify();
  }, []);
  const replace = useCallback((next: readonly string[]) => {
    try {
      window.localStorage.setItem(KEY, serializeShortlist(next));
      memory = null;
    } catch {
      memory = next;
    }
    notify();
  }, []);
  return { ids, toggle, replace };
}
