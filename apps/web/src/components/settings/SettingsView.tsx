"use client";

import { useCallback } from "react";
import { notifyConsentsChanged } from "@/components/legal/useConsents";
import { setTheme, useTheme } from "@/lib/theme-store";
import { AccountSection } from "./AccountSection";
import { DataSection } from "./DataSection";
import { ThemeSection } from "./ThemeSection";

/** Ekran Ustawienia: „Twoje dane” (eksport, usunięcie) i „Wygląd” (motyw). */
export function SettingsView() {
  const theme = useTheme();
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
