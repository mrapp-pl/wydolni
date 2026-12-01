"use client";

import { useCallback, useSyncExternalStore } from "react";
import { notifyConsentsChanged } from "@/components/legal/useConsents";
import { applyTheme, readTheme, THEME_KEY, type ThemeChoice } from "@/lib/theme";
import { AccountSection } from "./AccountSection";
import { DataSection } from "./DataSection";
import { ThemeSection } from "./ThemeSection";

// Wybór motywu jako zewnętrzny magazyn: na serwerze „systemowy”, w przeglądarce z localStorage
// (zmiana w innej karcie przychodzi zdarzeniem `storage`).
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

function setTheme(choice: ThemeChoice) {
  applyTheme(choice);
  listeners.forEach((l) => l());
}

/** Ekran Ustawienia: „Twoje dane” (eksport, usunięcie) i „Wygląd” (motyw). */
export function SettingsView() {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "system" as const);
  // Usunięcie danych czyści też klucz motywu (wracamy do systemowego) i zgody (sekcja Zgody odświeża stan).
  const onDeleted = useCallback(() => {
    setTheme("system");
    notifyConsentsChanged();
  }, []);
  return (
    <>
      <AccountSection />
      <DataSection onDeleted={onDeleted} />
      <ThemeSection value={theme} onChange={setTheme} />
    </>
  );
}
