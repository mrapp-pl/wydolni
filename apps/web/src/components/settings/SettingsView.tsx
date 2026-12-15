"use client";

import { useCallback } from "react";
import { notifyConsentsChanged } from "@/components/legal/useConsents";
import { setTheme, useTheme } from "@/lib/use-theme";
import { AccountSection } from "./AccountSection";
import { DataSection } from "./DataSection";
import { ModulesSection } from "./ModulesSection";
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
      <ModulesSection />
      <DataSection onDeleted={onDeleted} />
      <ThemeSection value={theme} onChange={setTheme} />
    </>
  );
}
