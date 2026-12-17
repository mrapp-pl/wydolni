"use client";

import { useSyncExternalStore } from "react";
import { normalizeHiddenTiles, parseHiddenTiles, setTileHidden, type HideableTile } from "@wydolni/core/tile-prefs";

// Które kafle celów na „Dziś” ukryto — tylko na tym urządzeniu (localStorage), bez zapisu na koncie.
// Klucz ma prefiks `wydolni:`, więc „Usuń wszystkie dane” czyści też tę preferencję. Brak localStorage = domyślnie (nic nie ukryte).

const KEY = "wydolni:hiddenTiles";
const NONE: readonly HideableTile[] = [];
const listeners = new Set<() => void>();
let memory: string | null = null; // ostatnia wartość, gdy localStorage jest niedostępny

function read(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

/** Zapisuje listę ukrytych kafli i powiadamia ekrany na tej karcie. */
export function saveHiddenTiles(list: readonly HideableTile[]): void {
  const raw = JSON.stringify(normalizeHiddenTiles([...list]));
  memory = raw;
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    // tryb prywatny / brak miejsca — preferencja działa do końca wizyty
  }
  for (const listener of listeners) listener();
}

export function toggleTile(current: readonly HideableTile[], key: HideableTile, hidden: boolean): void {
  saveHiddenTiles(setTileHidden(current, key, hidden));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Ukryte kafle (`[]` na serwerze i przy pustym schowku). Snapshot to tekst, więc React nie widzi fałszywych zmian. */
export function useHiddenTiles(): readonly HideableTile[] {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return raw ? parseHiddenTiles(raw) : NONE;
}
