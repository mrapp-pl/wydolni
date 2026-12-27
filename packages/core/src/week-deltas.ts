// Neutral "vs last week" deltas for the weekly report: up to four chips, shown only when both weeks have enough data.
// No good/bad judgement here (weight and kcal changes are not "better" or "worse"); rounding goes through core helpers.

import { addDays } from "./calendar";
import { dayRange, withoutOpenDay } from "./local-day";
import { round1, round2 } from "./round";
import type { TrendDay } from "./trends";
import { weightTrend } from "./wellness";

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

export interface TrendsWeekDeltasInput {
  days: readonly TrendDay[];
  runs: readonly { date: string; distanceKm: number }[];
  /** last day of the current 7-day window (local `YYYY-MM-DD`) */
  today: string;
}

const num = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

function snapshot(input: TrendsWeekDeltasInput, end: string): WeekSnapshot {
  const window = new Set(dayRange(end, 7));
  const rows = input.days.filter((d) => window.has(d.day));
  const kcal = rows.map((d) => d.intakeKcal).filter(num).filter((v) => v > 0);
  const sleep = rows.map((d) => d.sleepHours).filter(num).filter((v) => v > 0);
  const weight = weightTrend(
    input.days.map((d) => ({ day: d.day, weight_kg: d.weightKg })),
    end,
    7,
  );
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    kcalDays: kcal.length,
    avgKcal: mean(kcal),
    runKm: round2(input.runs.filter((r) => window.has(r.date)).reduce((s, r) => s + r.distanceKm, 0)),
    sleepNights: sleep.length,
    avgSleepHours: mean(sleep),
    weightEntries: weight.points.length,
    weightTrendKg: weight.average,
  };
}

/** Deltas for the Trends screens: the last 7 days against the 7 before them (weight uses the weekly average; calories skip today). */
export function trendsWeekDeltas(input: TrendsWeekDeltasInput): WeekDelta[] {
  const closed = { ...input, days: withoutOpenDay(input.days, input.today) };
  return weekDeltas(snapshot(closed, input.today), snapshot(closed, addDays(input.today, -7)));
}

/** Display params for one delta chip: signed difference and optional percent (`, +9%`); `fmt` formats numbers per locale. */
export function weekDeltaParams(d: WeekDelta, fmt: (n: number, digits: number) => string): { value: string; delta: string; pct: string } {
  const digits = d.key === "kcal" ? 0 : 1;
  const sign = (n: number, dg: number) => (n > 0 ? `+${fmt(n, dg)}` : n < 0 ? `−${fmt(Math.abs(n), dg)}` : fmt(0, dg));
  return { value: fmt(d.current, digits), delta: sign(d.diff, digits), pct: d.pct === null ? "" : `, ${sign(d.pct, 0)}%` };
}
