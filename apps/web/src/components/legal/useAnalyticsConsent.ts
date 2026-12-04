"use client";

import { useSyncExternalStore } from "react";
import {
  readAnalyticsConsent,
  readCookieSettingsOpen,
  subscribeAnalyticsConsent,
  type AnalyticsConsent,
} from "@/lib/analytics-consent";

const readNow = () => readAnalyticsConsent();

/** Decyzja o statystykach z localStorage; na serwerze i przy hydracji `undefined` (jeszcze nie wiadomo). */
export function useAnalyticsConsent(): AnalyticsConsent | null | undefined {
  return useSyncExternalStore(subscribeAnalyticsConsent, readNow, () => undefined);
}

/** Czy odwiedzający otworzył „Ustawienia cookies” (baner pokazany ponownie). */
export function useCookieSettingsOpen(): boolean {
  return useSyncExternalStore(subscribeAnalyticsConsent, readCookieSettingsOpen, () => false);
}
