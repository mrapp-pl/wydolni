"use client";

import { useSyncExternalStore } from "react";
import { normalizeModules, type AppModule } from "@wydolni/core";

// Wybór modułów (bieganie, żywienie, siłownia, podopieczni). Do czasu migracji z `profiles.modules`
// (zgłoszenie #2006, decyzja właściciela) trzymany lokalnie w tej przeglądarce; to preferencja menu, nie dane
// zdrowotne. Prefiks `wydolni:` — „Usuń wszystkie dane” czyści też ten klucz. null = jeszcze nie wybrano.

const KEY = "wydolni:modules";
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: AppModule[] | null } | null = null;

function read(): AppModule[] | null {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    // tryb prywatny — traktuj jak brak wyboru
  }
  if (cache && cache.raw === raw) return cache.value;
  let value: AppModule[] | null = null;
  try {
    value = raw ? normalizeModules(JSON.parse(raw)) : null;
  } catch {
    value = null;
  }
  cache = { raw, value };
  return value;
}

export function saveModules(modules: readonly AppModule[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(modules));
  } catch {
    // brak miejsca — wybór obowiązuje do odświeżenia
  }
  cache = null;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Wybrane moduły albo null (bez wyboru — menu według trybu konta). Na serwerze zawsze null. */
export function useModules(): AppModule[] | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

const noSubscribe = () => () => {};

/**
 * False on the server and during hydration, true once the browser choice can be read. Lets a screen tell
 * "not read yet" (show loading) apart from "never chosen" (`useModules()` is null in both cases).
 */
export function useModulesReady(): boolean {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}
