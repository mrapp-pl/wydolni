// Today's resting HR, HRV and sleep next to the user's own usual (median of the previous 28 days). Display only:
// states the difference, never interprets it. `hrvTrend` (7-day mean vs the normal range) feeds the readiness HRV signal.

import { addDays } from "./calendar";
import { mean, sampleSd } from "./stats";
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
 * HRV as a 7-day rolling mean against the user's own normal range (#2109): a single noisy morning does not move it.
 * Normal range = mean ± `bandSd` × SD of the `bandDays` days before the 7-day window. Thin data -> `insufficient`.
 */
export const HRV_TREND = {
  days: 7,
  minDays: 4,
  bandDays: 60,
  minBandDays: 21,
  bandSd: 0.5,
  /** the range is at least ± this part of the usual value — equal or rounded entries (SD 0) must not flag a 1 ms dip */
  minHalfFraction: 0.05,
  maxStreak: 60,
} as const;

export type HrvTrendState = "below" | "within" | "above" | "insufficient";

export interface HrvTrend {
  state: HrvTrendState;
  /** 7-day rolling mean ending on `day` (whole ms); absent when `insufficient` */
  mean7?: number;
  /** normal range (whole ms) and its centre, the user's 60-day mean; absent when `insufficient` */
  low?: number;
  high?: number;
  usual?: number;
  /** consecutive days, ending on `day`, whose own 7-day mean was below their range (0 unless `below`) */
  daysBelow: number;
}

function hrvState(rows: readonly WellnessRow[], day: string): Omit<HrvTrend, "daysBelow"> {
  const T = HRV_TREND;
  const pick = (r: WellnessRow) => (has(r.hrv_ms) && r.hrv_ms > 0 ? r.hrv_ms : null);
  const weekFrom = addDays(day, -(T.days - 1));
  const week = rows.filter((r) => r.day >= weekFrom && r.day <= day).map(pick).filter((v): v is number => v !== null);
  // The range comes from the 60 days before the 7-day window, so a sustained drop does not pull its own range down.
  const bandFrom = addDays(weekFrom, -T.bandDays);
  const band = rows.filter((r) => r.day >= bandFrom && r.day < weekFrom).map(pick).filter((v): v is number => v !== null);
  if (week.length < T.minDays || band.length < T.minBandDays) return { state: "insufficient" };
  const usual = mean(band);
  const half = Math.max(T.bandSd * sampleSd(band), T.minHalfFraction * usual);
  const low = Math.round(usual - half);
  const high = Math.round(usual + half);
  const mean7 = Math.round(mean(week));
  return { state: mean7 < low ? "below" : mean7 > high ? "above" : "within", mean7, low, high, usual: Math.round(usual) };
}

/** 7-day HRV mean vs the normal range on `day`, plus how many days in a row it has been below. */
export function hrvTrend(rows: readonly WellnessRow[], day: string): HrvTrend {
  const now = hrvState(rows, day);
  if (now.state !== "below") return { ...now, daysBelow: 0 };
  let daysBelow = 1;
  while (daysBelow < HRV_TREND.maxStreak && hrvState(rows, addDays(day, -daysBelow)).state === "below") daysBelow++;
  return { ...now, daysBelow };
}

/** Resting HR above the usual for several days in a row. The usual is the median of the 28 days before the last 7. */
export const RHR_ELEVATED = {
  /** a day counts when it is at least usual + max(this many bpm, 1 SD) */
  minBpm: 3,
  /** days in a row (ending today, or yesterday when today has no value) */
  minDays: 3,
  /** the days looked at; the baseline ends before them, so a longer rise does not raise its own usual */
  windowDays: 7,
} as const;

export interface RestingHrElevated {
  days: number;
  /** mean of those days, whole bpm */
  avgBpm: number;
  /** the user's usual, whole bpm */
  usualBpm: number;
}

/**
 * Null with fewer than 14 baseline days or a shorter run; a day without a value ends the run. One signal only: the
 * caller must combine it with a second one before suggesting anything (`weekObservations` does).
 */
export function restingHrElevated(rows: readonly Pick<WellnessRow, "day" | "resting_hr">[], today: string): RestingHrElevated | null {
  const R = RHR_ELEVATED;
  const byDay = new Map(rows.flatMap((r): [string, number][] => (has(r.resting_hr) && r.resting_hr > 0 ? [[r.day, r.resting_hr]] : [])));
  const windowFrom = addDays(today, -(R.windowDays - 1));
  const baseFrom = addDays(windowFrom, -SIGNAL_BASELINE.days);
  const base = [...byDay].filter(([d]) => d >= baseFrom && d < windowFrom).map(([, v]) => v);
  if (base.length < SIGNAL_BASELINE.minDays) return null;
  const usual = median(base);
  const threshold = usual + Math.max(R.minBpm, sampleSd(base));
  const run: number[] = [];
  for (let day = byDay.has(today) ? today : addDays(today, -1); day >= windowFrom; day = addDays(day, -1)) {
    const v = byDay.get(day);
    if (v === undefined || v < threshold) break;
    run.push(v);
  }
  return run.length >= R.minDays ? { days: run.length, avgBpm: Math.round(mean(run)), usualBpm: Math.round(usual) } : null;
}
