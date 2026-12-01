"use client";

import { useSyncExternalStore } from "react";
import { readAnalyticsConsent, subscribeAnalyticsConsent, type AnalyticsConsent } from "@/lib/analytics-consent";

/** Decyzja o statystykach z localStorage; na serwerze i przy hydracji `undefined` (jeszcze nie wiadomo). */
export function useAnalyticsConsent(): AnalyticsConsent | null | undefined {
  return useSyncExternalStore(subscribeAnalyticsConsent, readAnalyticsConsent, () => undefined);
}
