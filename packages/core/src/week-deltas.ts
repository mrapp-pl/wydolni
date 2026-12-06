// Neutral "vs last week" deltas for the weekly report: up to four chips, shown only when both weeks have enough data.
// No good/bad judgement here (weight and kcal changes are not "better" or "worse"); rounding goes through core helpers.

import { round1 } from "./round";

export const WEEK_DELTA_RULES = {
  /** logged days with kcal needed in each week to compare average intake */
  minKcalDays: 3,
  /** sleep nights logged in each week to compare average sleep */
  minSleepNights: 3,
  /** previous-week km below this: a percentage of a tiny number misleads */
  minPrevKm: 5,
  /** weight entries needed in each week for the weight trend change */
  minWeightEntries: 2,
} as const;

export type WeekDeltaKey = "kcal" | "runKm" | "sleepHours" | "weightKg";

export interface WeekSnapshot {
  kcalDays: number;
  avgKcal: number | null;
  runKm: number;
  sleepNights: number;
  avgSleepHours: number | null;
  weightEntries: number;
  /** weight trend at the end of the week (kg), e.g. from `weightTrend()` */
  weightTrendKg: number | null;
}

export interface WeekDelta {
  key: WeekDeltaKey;
  current: number;
  previous: number;
  /** current - previous, rounded (kcal whole, km/h/kg one decimal) */
  diff: number;
  /** relative change in percent; null when the previous value is 0 or the metric is absolute-only */
  pct: number | null;
}

const ok = (n: number | null): n is number => n !== null && Number.isFinite(n);

function delta(key: WeekDeltaKey, current: number, previous: number, digits: 0 | 1, withPct: boolean): WeekDelta {
  const raw = digits === 0 ? Math.round(current - previous) : round1(current - previous);
  const diff = raw === 0 ? 0 : raw; // no -0
  const pct = withPct && previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
  return { key, current: digits === 0 ? Math.round(current) : round1(current), previous: digits === 0 ? Math.round(previous) : round1(previous), diff, pct };
}

export function weekDeltas(current: WeekSnapshot | null | undefined, previous: WeekSnapshot | null | undefined): WeekDelta[] {
  if (!current || !previous) return [];
  const R = WEEK_DELTA_RULES;
  const out: WeekDelta[] = [];
  if (current.kcalDays >= R.minKcalDays && previous.kcalDays >= R.minKcalDays && ok(current.avgKcal) && ok(previous.avgKcal)) {
    out.push(delta("kcal", current.avgKcal, previous.avgKcal, 0, true));
  }
  if (Number.isFinite(current.runKm) && Number.isFinite(previous.runKm) && current.runKm >= 0 && previous.runKm >= R.minPrevKm) {
    out.push(delta("runKm", current.runKm, previous.runKm, 1, true));
  }
  if (current.sleepNights >= R.minSleepNights && previous.sleepNights >= R.minSleepNights && ok(current.avgSleepHours) && ok(previous.avgSleepHours)) {
    out.push(delta("sleepHours", current.avgSleepHours, previous.avgSleepHours, 1, false));
  }
  if (current.weightEntries >= R.minWeightEntries && previous.weightEntries >= R.minWeightEntries && ok(current.weightTrendKg) && ok(previous.weightTrendKg)) {
    out.push(delta("weightKg", current.weightTrendKg, previous.weightTrendKg, 1, false));
  }
  return out;
}
