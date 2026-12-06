// Display model for the optional "Patterns" card on the trends screen. Pure: turns the user's own logged days and
// runs into one item per pair (sleep -> next-day pace, intake -> weight change). It only states co-occurrence;
// there is no field about cause, advice or diagnosis. The UI writes the wording from `kind`/`state`/`direction`.

import { addDays } from "./calendar";
import {
  CORRELATION_MIN_PAIRS,
  CORRELATION_STRENGTH,
  correlate,
  intakeVsWeightChange,
  sleepVsNextDayPace,
  type CorrelationResult,
} from "./correlate";
import type { WellnessRow } from "./wellness";

export type PatternKind = "sleepPace" | "intakeWeight";
/** `insufficient` = too little data; `none` = enough data, effect negligible; `shown` = enough data and a visible effect. */
export type PatternState = "insufficient" | "none" | "shown";

export interface PatternItem {
  kind: PatternKind;
  state: PatternState;
  /** pairs found / pairs needed (for the neutral "N of M days" line) */
  n: number;
  minPairs: number;
  direction: "positive" | "negative" | "none";
  strength: "moderate" | "strong" | null;
  /** pairs cover fewer days than the core span threshold: add a "short period" caveat */
  shortSpan: boolean;
}

export interface PatternDay {
  day: string;
  weightKg?: number | null;
  intakeKcal?: number | null;
  sleepHours?: number | null;
}

export interface PatternRun {
  /** local date YYYY-MM-DD */
  date: string;
  distanceKm: number;
  durationS: number;
}

/** Runs of comparable effort: 3-15 km and a pace within this fraction of the user's median pace. */
export const PATTERN_RUNS = { minKm: 3, maxKm: 15, paceBand: 0.15 } as const;

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Comparable runs as `{day, paceSecPerKm}`; sleep vs pace is meaningless when a race is mixed with easy jogs. */
export function comparableRuns(runs: readonly PatternRun[]): { day: string; paceSecPerKm: number }[] {
  const all = runs
    .filter((r) => Number.isFinite(r.distanceKm) && Number.isFinite(r.durationS) && r.durationS > 0)
    .filter((r) => r.distanceKm >= PATTERN_RUNS.minKm && r.distanceKm <= PATTERN_RUNS.maxKm)
    .map((r) => ({ day: r.date, paceSecPerKm: r.durationS / r.distanceKm }));
  if (all.length === 0) return [];
  const mid = median(all.map((r) => r.paceSecPerKm));
  return all.filter((r) => Math.abs(r.paceSecPerKm - mid) <= mid * PATTERN_RUNS.paceBand);
}

function item(kind: PatternKind, res: CorrelationResult): PatternItem {
  const base = { kind, n: res.n, minPairs: CORRELATION_MIN_PAIRS, shortSpan: res.shortSpan };
  if (res.status === "insufficient") return { ...base, state: "insufficient", direction: "none", strength: null };
  // |r| below the weak threshold, or "weak" status, is negligible: say nothing about direction.
  if (res.status === "weak" || res.r === null || Math.abs(res.r) < CORRELATION_STRENGTH.weak) {
    return { ...base, state: "none", direction: "none", strength: null };
  }
  return { ...base, state: "shown", direction: res.direction, strength: res.status === "strong" ? "strong" : "moderate" };
}

/**
 * Patterns from the user's own data. `days` are the already consent-scoped trend days, so intake is absent without
 * nutrition consent and sleep/weight are absent without health consent: such a pair then simply has no data.
 */
export function patternsCard(days: readonly PatternDay[], runs: readonly PatternRun[]): PatternItem[] {
  const wellness: WellnessRow[] = days.map((d) => ({
    day: d.day,
    weight_kg: d.weightKg ?? null,
    sleep_minutes: d.sleepHours !== null && d.sleepHours !== undefined ? d.sleepHours * 60 : null,
  }));
  const kcalByDay = new Map<string, number>();
  for (const d of days) if (d.intakeKcal !== null && d.intakeKcal !== undefined) kcalByDay.set(d.day, d.intakeKcal);
  const sleepPace = correlate(sleepVsNextDayPace(wellness, comparableRuns(runs)));
  const intakeWeight = correlate(intakeVsWeightChange(kcalByDay, wellness));
  return [item("sleepPace", sleepPace), item("intakeWeight", intakeWeight)];
}

/** Earliest day worth loading runs from (kept in step with the trends history window). */
export const patternsRunsFrom = (today: string, historyDays: number) => addDays(today, -(historyDays - 1));
