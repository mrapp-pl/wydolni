// Suggests which planned session an imported run most likely belongs to. Pure rules (no AI): same local day,
// still pending, run (not race), distance within a tolerance; the closest by distance wins. A suggestion only —
// the UI links the run and marks the day done after the user confirms.

import type { AdaptDay } from "./plan-adapt";

/** Relative distance tolerance (the run vs. the planned session), e.g. 0.3 = ±30 %. */
export const PLAN_MATCH_TOLERANCE = 0.3;
/** Never stricter than this absolute window, so short sessions are not rejected over a few hundred metres. */
export const PLAN_MATCH_MIN_WINDOW_KM = 1;

export interface PlanMatchActivity {
  /** Local day, `YYYY-MM-DD`. */
  date: string;
  distanceKm: number;
}

/**
 * The pending planned run on the activity's local day whose distance is closest to the activity, or null when the
 * day has none or no session is within tolerance. Duration-only sessions (no planned km) are never matched.
 */
export function suggestPlannedSession<T extends AdaptDay>(activity: PlanMatchActivity, plan: readonly T[]): T | null {
  if (!(activity.distanceKm > 0)) return null;
  let best: T | null = null;
  let bestGap = Infinity;
  for (const d of plan) {
    if (d.date !== activity.date || d.kind !== "run" || d.status !== "planned" || !(d.distanceKm > 0)) continue;
    const gap = Math.abs(activity.distanceKm - d.distanceKm);
    const window = Math.max(PLAN_MATCH_MIN_WINDOW_KM, d.distanceKm * PLAN_MATCH_TOLERANCE);
    if (gap > window) continue;
    if (gap < bestGap || (gap === bestGap && best !== null && d.id < best.id)) {
      best = d;
      bestGap = gap;
    }
  }
  return best;
}
