// Example results shown on the calculators hub (web, panel, mobile): one source, computed by the same core functions
// as the calculators themselves — never typed by hand. Example input: a 10 km race in 50:00.

import { kmEffort, marathonPrediction, raceDistanceKm, solvePaceTimeDistance } from "./calculators";
import { carbsTarget } from "./fueling";
import { t10kFromResult, trainingPaces } from "./paces";
import { predictRace } from "./predict";
import { formatDuration, formatPace } from "./time";

export const FEATURED_EXAMPLE_IDS = ["pace", "predict", "trainingPaces", "kmEffort", "gels"] as const;
export type FeaturedExampleId = (typeof FEATURED_EXAMPLE_IDS)[number];

const EXAMPLE_10K_S = 50 * 60;

/** Example result of a featured calculator as display text; null when the inputs give no result. */
export function calcExample(id: FeaturedExampleId): string | null {
  switch (id) {
    case "pace": {
      const r = solvePaceTimeDistance({ solveFor: "pace", distanceKm: 10, timeSeconds: EXAMPLE_10K_S });
      return r ? formatPace(r.paceSecPerKm) : null;
    }
    case "predict": {
      const p = predictRace(EXAMPLE_10K_S, 10, raceDistanceKm("hm"));
      return p ? formatDuration((p.range.fast + p.range.slow) / 2) : null;
    }
    case "trainingPaces": {
      const t10k = t10kFromResult({ kind: "10k", timeSeconds: EXAMPLE_10K_S });
      if (t10k === null) return null;
      const easy = trainingPaces(t10k).E;
      return `${formatPace(easy.fast)}–${formatPace(easy.slow)}`;
    }
    case "kmEffort": {
      const k = kmEffort(30, 1200);
      return k ? String(Math.round(k.effortKm)) : null;
    }
    case "gels": {
      const c = carbsTarget(3.5 * 3600);
      return c.range ? `${c.range.min}–${c.range.max}` : null;
    }
  }
}

/** Sentence calculator on the home page: "I run [distance] km in [time] — that is [pace], and a marathon would take [time]". */
export interface HeroSentenceResult {
  paceSecPerKm: number;
  /** Midpoint of the marathon prediction range, seconds; null when the run is itself marathon length or no prediction exists. */
  marathonSeconds: number | null;
}

export const HERO_SENTENCE_DEFAULT = { distanceKm: 10, timeSeconds: EXAMPLE_10K_S } as const;

/** One shared computation for the home hero (server default and client update). Null for non-positive or absurd input. */
export function heroSentence(distanceKm: number, timeSeconds: number): HeroSentenceResult | null {
  if (!(distanceKm >= 1 && distanceKm <= 100) || !(timeSeconds > 0)) return null;
  const r = solvePaceTimeDistance({ solveFor: "pace", distanceKm, timeSeconds });
  if (!r) return null;
  const m = marathonPrediction(timeSeconds, distanceKm);
  return {
    paceSecPerKm: r.paceSecPerKm,
    marathonSeconds: m ? (m.prediction.range.fast + m.prediction.range.slow) / 2 : null,
  };
}
