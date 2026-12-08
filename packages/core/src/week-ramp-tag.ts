// Calendar week tag: "ramping fast" or "lighter" for the plan week in progress, from the weekly load history.
// Pure rules over numbers (thresholds come from OBSERVATION_RULES, shared with the weekly observations).
// A hint only: the plan is never changed automatically and the wording is guidance, not a warning.

import { OBSERVATION_RULES, loadRampPct } from "./week-observations";
import { sessionLoad } from "./training-load";

export type WeekRampTag = "ramping" | "lighter";

/** Finished weeks with data needed before any tag is shown. */
export const RAMP_TAG_MIN_WEEKS = 3;

export interface PlannedLoadDay {
  date: string;
  /** planned duration in seconds; null/0 = unknown */
  durationS: number | null;
  unitCode?: string | null;
  race?: boolean;
}

/**
 * Planned load of one plan week (minutes × estimated RPE, same unit as `weeklyLoadTotals`).
 * Returns null when there is nothing planned or a planned session has no duration (a guess would mislead).
 */
export function plannedWeekLoad(days: readonly PlannedLoadDay[]): number | null {
  if (days.length === 0) return null;
  let total = 0;
  for (const d of days) {
    if (d.durationS === null || !Number.isFinite(d.durationS) || d.durationS <= 0) return null;
    total += sessionLoad({ date: d.date, durationS: d.durationS, rpe: null, sport: "run", unitCode: d.unitCode ?? null, race: d.race ?? false }).load;
  }
  return total > 0 ? Math.round(total) : null;
}

/**
 * `finishedLoads`: weekly load of the finished weeks before the plan week, oldest first (null = week without activity).
 * "ramping": the planned week would be the third rise of more than 10% in a row (the same rule as the LOAD_RAMP observation).
 * "lighter": the planned week is at least 15% below the last finished week.
 * Fewer than 3 finished weeks with data, or an unknown planned load -> no tag.
 */
export function upcomingWeekTag(finishedLoads: readonly (number | null)[], plannedLoad: number | null): WeekRampTag | null {
  const R = OBSERVATION_RULES;
  if (plannedLoad === null || !Number.isFinite(plannedLoad) || plannedLoad <= 0) return null;
  const last = finishedLoads.slice(-RAMP_TAG_MIN_WEEKS);
  if (last.length < RAMP_TAG_MIN_WEEKS || last.some((v) => v === null || !Number.isFinite(v) || v <= 0)) return null;
  if (loadRampPct([...finishedLoads, plannedLoad]) !== null) return "ramping";
  const previous = last[last.length - 1] as number;
  return plannedLoad / previous - 1 <= -R.rampDeload ? "lighter" : null;
}

/**
 * Planned load of the plan week vs the last finished week, rounded to whole percent (positive = heavier).
 * Same silence rules as `upcomingWeekTag`: fewer than 3 finished weeks with data or an unknown planned load -> null.
 */
export function plannedLoadChangePct(finishedLoads: readonly (number | null)[], plannedLoad: number | null): number | null {
  if (plannedLoad === null || !Number.isFinite(plannedLoad) || plannedLoad <= 0) return null;
  const last = finishedLoads.slice(-RAMP_TAG_MIN_WEEKS);
  if (last.length < RAMP_TAG_MIN_WEEKS || last.some((v) => v === null || !Number.isFinite(v) || v <= 0)) return null;
  const previous = last[last.length - 1] as number;
  return Math.round((plannedLoad / previous - 1) * 100);
}
