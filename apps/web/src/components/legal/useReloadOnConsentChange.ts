"use client";

import { useEffect, useRef } from "react";
import type { ConsentStates } from "@wydolni/data/consents";

/** A screen that skipped the data it had no consent for reads again once a consent is given or withdrawn on it. */
export function useReloadOnConsentChange(states: ConsentStates | null, reload: () => void): void {
  const key = states ? `${states.health_data.granted}|${states.nutrition_data.granted}` : null;
  const previous = useRef<string | null>(null);
  useEffect(() => {
    if (key === null) return;
    if (previous.current !== null && previous.current !== key) reload();
    previous.current = key;
  }, [key, reload]);
}
