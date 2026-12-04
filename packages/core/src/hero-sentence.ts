// Home-page sentence calculator: "I run [distance] km in [time] — that is [pace], and a marathon would take [time]".
// Kept in its own small module (imports only time + predict) so the client bundle of the home page stays small.

import { predictRace } from "./predict";
import { paceFrom } from "./time";

const MARATHON_KM = 42.195;

export interface HeroSentenceResult {
  paceSecPerKm: number;
  /** Midpoint of the marathon prediction range, seconds; null when the run is itself marathon length or no prediction exists. */
  marathonSeconds: number | null;
}

export const HERO_SENTENCE_DEFAULT = { distanceKm: 10, timeSeconds: 50 * 60 } as const;

/** One shared computation for the home hero (server default and client update). Null for non-positive or absurd input. */
export function heroSentence(distanceKm: number, timeSeconds: number): HeroSentenceResult | null {
  if (!(distanceKm >= 1 && distanceKm <= 100) || !(timeSeconds > 0)) return null;
  const pace = paceFrom(timeSeconds, distanceKm);
  if (pace === null) return null;
  const p = Math.abs(distanceKm - MARATHON_KM) < 0.05 ? null : predictRace(timeSeconds, distanceKm, MARATHON_KM);
  return { paceSecPerKm: pace, marathonSeconds: p ? (p.range.fast + p.range.slow) / 2 : null };
}
