// Example results shown on the calculators hub (web, panel, mobile): one source, computed by the same core functions
// as the calculators themselves — never typed by hand. Example input: a 10 km race in 50:00.

import { kmEffort, raceDistanceKm, solvePaceTimeDistance } from "./calculators";
import { carbsTarget } from "./fueling";
import { t10kFromResult, trainingPaces } from "./paces";
import { predictRace } from "./predict";
import { formatDuration, formatPace } from "./time";

export const FEATURED_EXAMPLE_IDS = ["pace", "predict", "trainingPaces", "kmEffort", "gels"] as const;
export type FeaturedExampleId = (typeof FEATURED_EXAMPLE_IDS)[number];

const EXAMPLE_10K_S = 50 * 60;

/** Per-tool examples are separate exports so a calculator imports only its own (keeps embed bundles small). */
export function paceExample(): string | null {
  const r = solvePaceTimeDistance({ solveFor: "pace", distanceKm: 10, timeSeconds: EXAMPLE_10K_S });
  return r ? formatPace(r.paceSecPerKm) : null;
}

export function predictExample(): string | null {
  const p = predictRace(EXAMPLE_10K_S, 10, raceDistanceKm("hm"));
  return p ? formatDuration((p.range.fast + p.range.slow) / 2) : null;
}

export function trainingPacesExample(): string | null {
  const t10k = t10kFromResult({ kind: "10k", timeSeconds: EXAMPLE_10K_S });
  if (t10k === null) return null;
  const easy = trainingPaces(t10k).E;
  return `${formatPace(easy.fast)}–${formatPace(easy.slow)}`;
}

export function kmEffortExample(): string | null {
  const k = kmEffort(30, 1200);
  return k ? String(Math.round(k.effortKm)) : null;
}

export function gelsExample(): string | null {
  const c = carbsTarget(3.5 * 3600);
  return c.range ? `${c.range.min}–${c.range.max}` : null;
}

/** Example result of a featured calculator as display text; null when the inputs give no result. */
export function calcExample(id: FeaturedExampleId): string | null {
  switch (id) {
    case "pace":
      return paceExample();
    case "predict":
      return predictExample();
    case "trainingPaces":
      return trainingPacesExample();
    case "kmEffort":
      return kmEffortExample();
    case "gels":
      return gelsExample();
  }
}
