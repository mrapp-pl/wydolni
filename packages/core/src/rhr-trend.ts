// Resting heart rate against the user's own normal band (#2346): median of the 28 days before the last 7, plus or minus
// the larger of `minHalfBpm` and one SD. States where the last days sit, never interprets it: a single reading outside
// the band says nothing, and the caller must combine this with a second signal before suggesting anything.

import { addDays } from "./calendar";
import { median, sampleSd } from "./stats";

export const RHR_BAND = {
  /** days looked at, ending today; the band ends before them so a longer rise does not raise its own usual */
  windowDays: 7,
  /** days before the window that make the band */
  baselineDays: 28,
  /** readings in the baseline needed to show a band at all */
  minReadings: 10,
  /** the band is at least ± this many bpm — equal or rounded entries (SD 0) must not flag a 1 bpm change */
  minHalfBpm: 3,
  /** consecutive days outside the band before it is named */
  minRun: 3,
  /** plausible resting heart rate (bpm); anything else is a data error and ignored */
  minBpm: 25,
  maxBpm: 130,
} as const;

export interface RhrDay {
  /** local date YYYY-MM-DD */
  day: string;
  rhr?: number | null;
}

export type RhrBandState = "above" | "below" | "within" | "insufficient";

export interface RhrBandResult {
  state: RhrBandState;
  /** the user's normal band and its centre (whole bpm); absent when `insufficient` */
  low?: number;
  high?: number;
  usual?: number;
  /** readings that make the band, and how many are still missing for it */
  readings: number;
  missing: number;
  /** newest reading in the window and its day; absent when the window has none */
  latest?: { day: string; bpm: number };
  /** consecutive days, ending today (or yesterday when today has no value), above / below the band */
  daysAbove: number;
  daysBelow: number;
}

export function restingHrBand(rows: readonly RhrDay[], today: string): RhrBandResult {
  const R = RHR_BAND;
  const byDay = new Map<string, number>();
  for (const r of rows) {
    if (typeof r.rhr === "number" && Number.isFinite(r.rhr) && r.rhr >= R.minBpm && r.rhr <= R.maxBpm) byDay.set(r.day, r.rhr);
  }
  const windowFrom = addDays(today, -(R.windowDays - 1));
  const baseFrom = addDays(windowFrom, -R.baselineDays);
  const base = [...byDay].filter(([d]) => d >= baseFrom && d < windowFrom).map(([, v]) => v);
  let latest: RhrBandResult["latest"];
  for (let d = today; d >= windowFrom; d = addDays(d, -1)) {
    const v = byDay.get(d);
    if (v !== undefined) {
      latest = { day: d, bpm: v };
      break;
    }
  }
  const missing = Math.max(0, R.minReadings - base.length);
  if (missing > 0) return { state: "insufficient", readings: base.length, missing, ...(latest ? { latest } : {}), daysAbove: 0, daysBelow: 0 };
  const usual = median(base);
  const half = Math.max(R.minHalfBpm, sampleSd(base));
  const low = Math.round(usual - half);
  const high = Math.round(usual + half);
  let daysAbove = 0;
  let daysBelow = 0;
  // A day without a value ends the run; today without a value does not (the morning may not be logged yet).
  for (let d = byDay.has(today) ? today : addDays(today, -1); d >= windowFrom; d = addDays(d, -1)) {
    const v = byDay.get(d);
    if (v === undefined) break;
    if (v > high && daysBelow === 0) daysAbove++;
    else if (v < low && daysAbove === 0) daysBelow++;
    else break;
  }
  const state: RhrBandState = daysAbove >= R.minRun ? "above" : daysBelow >= R.minRun ? "below" : "within";
  return {
    state,
    low,
    high,
    usual: Math.round(usual),
    readings: base.length,
    missing: 0,
    ...(latest ? { latest } : {}),
    daysAbove: state === "above" ? daysAbove : 0,
    daysBelow: state === "below" ? daysBelow : 0,
  };
}
