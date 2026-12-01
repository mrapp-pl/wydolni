"use client";

import { useSyncExternalStore } from "react";
import { Analytics } from "@vercel/analytics/next";
import { analyticsUrl } from "@wydolni/core/analytics-url";
import { isEmbedPath } from "@/lib/embed";

/**
 * Statystyki odwiedzin bez cookies (Vercel Web Analytics): bez identyfikatorów w przeglądarce, więc bez banera.
 * Wysyłamy tylko oczyszczoną ścieżkę strony (`analyticsUrl`); zdarzeń własnych nie ma.
 * Renderowane tylko we wdrożeniu produkcyjnym Vercel (layout sprawdza VERCEL_ENV).
 */
export function WebAnalytics() {
  // Widżety do osadzenia (/embed/*) nie niosą żadnych skryptów statystyk: skrypt ładujemy dopiero po sprawdzeniu adresu
  // (bez usePathname — w głównym layoucie uczyniłby wszystkie strony dynamicznymi).
  const allowed = useSyncExternalStore(
    () => () => undefined,
    () => !isEmbedPath(window.location.pathname),
    () => false,
  );
  if (!allowed) return null;
  return (
    <Analytics
      beforeSend={(event) => {
        const url = analyticsUrl(event.url);
        return url ? { ...event, url } : null;
      }}
    />
  );
}
