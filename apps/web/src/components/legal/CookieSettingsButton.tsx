"use client";

import { openCookieSettings } from "@/lib/analytics-consent";
import { useCookieSettingsOpen } from "./useAnalyticsConsent";

/** „Ustawienia cookies” w stopce: ponownie pokazuje baner zgody (zmiana albo wycofanie zgody na statystyki). */
export function CookieSettingsButton({ label, className }: { label: string; className?: string }) {
  const open = useCookieSettingsOpen();
  return (
    <button type="button" className={className} aria-expanded={open} onClick={openCookieSettings}>
      {label}
    </button>
  );
}
