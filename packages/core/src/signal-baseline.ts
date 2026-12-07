// Today's resting HR, HRV and sleep next to the user's own usual (median of the previous 28 days). Display only:
// states the difference, never interprets it; the readiness verdict is computed elsewhere and is unchanged.

import { addDays } from "./calendar";
import type { WellnessRow } from "./wellness";

export type BaselineSignalKey = "rhr" | "hrv" | "sleep";

/** Window before `day` and the minimum number of baseline days with a value. */
export const SIGNAL_BASELINE = { days: 28, minDays: 14 } as const;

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

const SIGNALS: { key: BaselineSignalKey; pick: (r: WellnessRow) => number | null; step: number }[] = [
  { key: "rhr", pick: (r) => (has(r.resting_hr) ? r.resting_hr : null), step: 1 },
  { key: "hrv", pick: (r) => (has(r.hrv_ms) ? r.hrv_ms : null), step: 1 },
  { key: "sleep", pick: (r) => (has(r.sleep_minutes) ? r.sleep_minutes / 60 : null), step: 0.1 },
];

/** Round to the display step (1 or 0.1) without float noise. */
const roundTo = (v: number, step: number) => (step === 1 ? Math.round(v) : Math.round(v * 10) / 10);

/**
 * Per signal: today's value vs the median of the 28 days before `day` (today excluded, missing values ignored).
 * Needs 14 baseline days with a value, otherwise `noBaseline`. Always returns the three rows in a fixed order.
 */
export function signalVsBaseline(rows: readonly WellnessRow[], day: string): SignalVsBaseline[] {
  const from = addDays(day, -SIGNAL_BASELINE.days);
  const today = rows.find((r) => r.day === day);
  const window = rows.filter((r) => r.day >= from && r.day < day);
  return SIGNALS.map(({ key, pick, step }): SignalVsBaseline => {
    const raw = today ? pick(today) : null;
    if (raw === null) return { key, state: "noToday" };
    const value = roundTo(raw, step);
    const base = window.map(pick).filter((v): v is number => v !== null);
    if (base.length < SIGNAL_BASELINE.minDays) return { key, state: "noBaseline", value };
    const usual = roundTo(median(base), step);
    // Difference of the displayed numbers, so the sentence always matches what the user reads.
    const delta = roundTo(Math.abs(value - usual), step);
    return { key, state: "ok", value, usual, diff: delta, direction: delta === 0 ? "same" : value > usual ? "above" : "below" };
  });
}
