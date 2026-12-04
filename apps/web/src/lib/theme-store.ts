"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, readTheme, THEME_KEY, type ThemeChoice } from "./theme";

// Theme choice as an external store: "system" on the server, localStorage in the browser.
// A change in another tab arrives as a `storage` event. Shared by the settings screen and the public ThemeSwitch.
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === THEME_KEY) {
      applyTheme(readTheme());
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function setTheme(choice: ThemeChoice): void {
  applyTheme(choice);
  listeners.forEach((l) => l());
}

export function useTheme(): ThemeChoice {
  return useSyncExternalStore(subscribe, readTheme, () => "system" as const);
}
