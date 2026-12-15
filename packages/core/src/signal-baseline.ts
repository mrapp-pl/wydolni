// Today's resting HR, HRV and sleep next to the user's own usual (median of the previous 28 days). Display only:
// states the difference, never interprets it; the readiness verdict is computed elsewhere and is unchanged.

import { addDays } from "./calendar";
import type { WellnessRow } from "./wellness";

export type BaselineSignalKey = "rhr" | "hrv" | "sleep";
/** The day sheet also compares weight. */
export type DaySignalKey = BaselineSignalKey | "weight";

/** Window before `day` and the minimum number of baseline days with a value. */
export const SIGNAL_BASELINE = { days: 28, minDays: 14 } as const;
/** The day sheet is more forgiving than the readiness card: 10 baseline days with a value are enough. */
export const DAY_USUAL_MIN_DAYS = 10;

export interface DaySignalVsUsual extends Omit<SignalVsBaseline, "key"> {
  key: DaySignalKey;
}

export interface SignalVsBaseline {
  key: BaselineSignalKey;
  /** `noToday`: nothing logged today; `noBaseline`: fewer than 14 usable days before today. */
  state: "ok" | "noToday" | "noBaseline";
  /** Today's value in display units: bpm, ms, hours (one decimal). Present unless `noToday`. */
  value?: number;
  /** Median of the previous 28 days, same unit. Present only when `ok`. */
  usual?: number;
  /** Absolute difference from the usual, same unit, between the displayed `value` and `usual` (whole bpm/ms, 0.1 h). Present only when `ok`. */
  diff?: number;
  direction?: "above" | "below" | "same";
}

const has = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v);

function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

const SIGNALS: { key: DaySignalKey; pick: (r: WellnessRow) => number | null; step: number }[] = [
  { key: "rhr", pick: (r) => (has(r.resting_hr) ? r.resting_hr : null), step: 1 },
  { key: "hrv", pick: (r) => (has(r.hrv_ms) ? r.hrv_ms : null), step: 1 },
  { key: "sleep", pick: (r) => (has(r.sleep_minutes) ? r.sleep_minutes / 60 : null), step: 0.1 },
  { key: "weight", pick: (r) => (has(r.weight_kg) ? r.weight_kg : null), step: 0.1 },
];

/** Round to the display step (1 or 0.1) without float noise. */
const roundTo = (v: number, step: number) => (step === 1 ? Math.round(v) : Math.round(v * 10) / 10);

function compare(rows: readonly WellnessRow[], day: string, keys: readonly DaySignalKey[], minDays: number): DaySignalVsUsual[] {
  const from = addDays(day, -SIGNAL_BASELINE.days);
  const today = rows.find((r) => r.day === day);
  const window = rows.filter((r) => r.day >= from && r.day < day);
  return SIGNALS.filter((s) => keys.includes(s.key)).map(({ key, pick, step }): DaySignalVsUsual => {
    const raw = today ? pick(today) : null;
    if (raw === null) return { key, state: "noToday" };
    const value = roundTo(raw, step);
    const base = window.map(pick).filter((v): v is number => v !== null);
    if (base.length < minDays) return { key, state: "noBaseline", value };
    const usual = roundTo(median(base), step);
    // Difference of the displayed numbers, so the sentence always matches what the user reads.
    const delta = roundTo(Math.abs(value - usual), step);
    return { key, state: "ok", value, usual, diff: delta, direction: delta === 0 ? "same" : value > usual ? "above" : "below" };
  });
}

/**
 * Per signal: today's value vs the median of the 28 days before `day` (today excluded, missing values ignored).
 * Needs 14 baseline days with a value, otherwise `noBaseline`. Always returns the three rows in a fixed order.
 */
export function signalVsBaseline(rows: readonly WellnessRow[], day: string): SignalVsBaseline[] {
  return compare(rows, day, ["rhr", "hrv", "sleep"], SIGNAL_BASELINE.minDays) as SignalVsBaseline[];
}

/**
 * Day sheet: the values logged on `day` (resting HR, HRV, sleep, weight) next to the user's usual (28-day median
 * before the day). Only rows with `ok` state: nothing logged that day or fewer than `DAY_USUAL_MIN_DAYS` days of history
 * means no row. Display only; states the difference, never interprets it.
 */
export function dayVsUsual(rows: readonly WellnessRow[], day: string): DaySignalVsUsual[] {
  return compare(rows, day, ["sleep", "weight", "rhr", "hrv"], DAY_USUAL_MIN_DAYS).filter((r) => r.state === "ok");
}

/**
 * HRV trend (#2109): the 7-day rolling mean against the user's normal band (mean ± 0.5 SD of the 60 days before
 * that week, never narrower than ± `minBandPct` of the mean, so a very steady history does not turn every small dip
 * into "below").
 */
export const HRV_TREND = {
  windowDays: 7,
  /** values needed inside the 7-day window */
  minWindowValues: 4,
  baselineDays: 60,
  /** values needed in the 60-day baseline */
  minBaselineValues: 21,
  /** half-width of the normal band, in standard deviations */
  bandSd: 0.5,
  /** minimum half-width of the band, as a fraction of the baseline mean */
  minBandPct: 0.07,
  /** how far back `daysBelow` looks */
  maxStreakDays: 14,
} as const;

export interface HrvTrend {
  state: "below" | "within" | "above" | "insufficient";
  /** 7-day mean ending on `day`, whole ms (absent when `insufficient`) */
  mean7?: number;
  /** normal band, whole ms (absent when `insufficient`) */
  low?: number;
  high?: number;
  /** consecutive days, ending on `day`, whose own 7-day mean was below the band (0 unless `below`) */
  daysBelow: number;
}

function hrvMean(byDay: ReadonlyMap<string, number>, end: string): number | null {
  const values: number[] = [];
  for (let i = 0; i < HRV_TREND.windowDays; i++) {
    const v = byDay.get(addDays(end, -i));
    if (v !== undefined) values.push(v);
  }
  return values.length >= HRV_TREND.minWindowValues ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

/** HRV 7-day mean vs the user's own normal band; `insufficient` with thin data (see `HRV_TREND`). */
export function hrvTrend(rows: readonly WellnessRow[], day: string): HrvTrend {
  const T = HRV_TREND;
  const byDay = new Map<string, number>();
  for (const r of rows) if (has(r.hrv_ms) && r.hrv_ms > 0) byDay.set(r.day, r.hrv_ms);
  const mean7 = hrvMean(byDay, day);
  const baseEnd = addDays(day, -T.windowDays);
  const baseFrom = addDays(baseEnd, -(T.baselineDays - 1));
  const base = [...byDay.entries()].filter(([d]) => d >= baseFrom && d <= baseEnd).map(([, v]) => v);
  if (mean7 === null || base.length < T.minBaselineValues) return { state: "insufficient", daysBelow: 0 };
  const mean = base.reduce((a, b) => a + b, 0) / base.length;
  const sd = Math.sqrt(base.reduce((a, b) => a + (b - mean) ** 2, 0) / base.length);
  const half = Math.max(T.bandSd * sd, T.minBandPct * mean);
  const low = mean - half;
  const high = mean + half;
  const state = mean7 < low ? "below" : mean7 > high ? "above" : "within";
  let daysBelow = 0;
  if (state === "below") {
    for (let i = 0; i < T.maxStreakDays; i++) {
      const m = hrvMean(byDay, addDays(day, -i));
      if (m === null || m >= low) break;
      daysBelow++;
    }
  }
  return { state, mean7: Math.round(mean7), low: Math.round(low), high: Math.round(high), daysBelow };
}
