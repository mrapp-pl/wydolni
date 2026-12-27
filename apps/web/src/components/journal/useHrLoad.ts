"use client";

import { useEffect, useState } from "react";
import type { HrLoadInputs } from "@wydolni/core/hr-load";
import type { KeyValueStore } from "@wydolni/data";
import { loadHrLoadInputs } from "@wydolni/data/hr-load";
import { getStore } from "@/lib/data";

/** An athlete's account in the coach view: their read-only store and whether they shared health data. */
export interface AthleteSource {
  store: KeyValueStore;
  readResting: boolean;
}

export type HrLoadState = { kind: "loading" } | { kind: "loaded"; inputs: HrLoadInputs | null };

/** Heart-rate inputs of the training load: the user's own, or the athlete's in the coach view. `inputs` null = failed read. */
export function useHrLoad(today: string, athlete?: AthleteSource): HrLoadState {
  const store = athlete?.store;
  const readResting = athlete?.readResting;
  const [state, setState] = useState<HrLoadState>({ kind: "loading" });
  useEffect(() => {
    let alive = true;
    loadHrLoadInputs(store ?? getStore(), today, { readResting }).then(
      (inputs) => {
        if (alive) setState({ kind: "loaded", inputs });
      },
      () => {
        if (alive) setState({ kind: "loaded", inputs: null });
      },
    );
    return () => {
      alive = false;
    };
  }, [store, readResting, today]);
  return state;
}
