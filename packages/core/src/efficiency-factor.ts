// Efficiency factor (EF): running speed per heartbeat = speed [m/min] / average heart rate [bpm].
// A higher EF at a similar effort means more speed for the same heart rate. Two runs can be compared.

import { addDays } from "./calendar";

export const EFFICIENCY_RANGE = {
  paceSPerKm: { min: 120, max: 1200 },
  heartRateBpm: { min: 60, max: 230 },
} as const;

export interface EfficiencyComparison {
  efficiencyA: number;
  efficiencyB: number;
  /** change from A to B in percent, rounded to 0.1 (positive = B is more efficient) */
  changePercent: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** EF rounded to 0.01 m/min per bpm; null outside the range or for non-finite input. */
export function efficiencyFactor(paceSPerKm: number, avgHeartRateBpm: number): number | null {
  const { paceSPerKm: p, heartRateBpm: h } = EFFICIENCY_RANGE;
  if (!Number.isFinite(paceSPerKm) || paceSPerKm < p.min || paceSPerKm > p.max) return null;
  if (!Number.isFinite(avgHeartRateBpm) || avgHeartRateBpm < h.min || avgHeartRateBpm > h.max) return null;
  const metersPerMinute = 60000 / paceSPerKm;
  return round2(metersPerMinute / avgHeartRateBpm);
}

/** Compares two runs (A earlier, B later); null when either run is out of range. */
export function compareEfficiency(
  a: { paceSPerKm: number; heartRateBpm: number },
  b: { paceSPerKm: number; heartRateBpm: number },
): EfficiencyComparison | null {
  const ea = efficiencyFactor(a.paceSPerKm, a.heartRateBpm);
  const eb = efficiencyFactor(b.paceSPerKm, b.heartRateBpm);
  if (ea === null || eb === null) return null;
  // Compare unrounded values so rounding of the two EFs does not distort the percentage.
  const rawA = 60000 / a.paceSPerKm / a.heartRateBpm;
  const rawB = 60000 / b.paceSPerKm / b.heartRateBpm;
  return { efficiencyA: ea, efficiencyB: eb, changePercent: Math.round((rawB / rawA - 1) * 1000) / 10 };
}

// ── Efficiency of one run vs the user's recent comparable runs (#1616) ───────

/** At least this many comparable recent runs are needed before any line is shown. */
export const MIN_COMPARABLE_RUNS = 3;
/** A run is comparable when its distance is within this fraction of the current run's distance. */
export const COMPARABLE_DISTANCE_TOLERANCE = 0.25;
/** Look-back window for recent runs, in days. */
export const COMPARABLE_WINDOW_DAYS = 90;
/** Changes within this many percent read as "similar". */
export const EF_SIMILAR_BAND_PERCENT = 2;

export interface EfficiencyRun {
  /** local date, YYYY-MM-DD */
  date: string;
  distanceM: number;
  durationS: number;
  avgHeartRateBpm: number;
}

export interface EfficiencyVsRecent {
  /** number of comparable recent runs used */
  n: number;
  /** current run vs the typical (median pace and heart rate) comparable run, percent, 0.1 */
  changePercent: number;
  kind: "higher" | "lower" | "similar";
}

function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/**
 * Compares one run's efficiency factor with the user's recent runs of similar distance (the
 * previous `COMPARABLE_WINDOW_DAYS` days; the current run itself and later runs are ignored).
 * Null without heart rate, with out-of-range values or with fewer than `MIN_COMPARABLE_RUNS` comparable runs.
 * Description only; never advice.
 */
export function efficiencyVsRecent(current: EfficiencyRun, recent: readonly EfficiencyRun[]): EfficiencyVsRecent | null {
  const paceOf = (r: EfficiencyRun) => (r.distanceM > 0 && r.durationS > 0 ? (r.durationS / r.distanceM) * 1000 : NaN);
  const curPace = paceOf(current);
  if (efficiencyFactor(curPace, current.avgHeartRateBpm) === null) return null;
  const from = windowStart(current.date, COMPARABLE_WINDOW_DAYS);
  const peers = recent.filter(
    (r) =>
      r.date < current.date &&
      r.date >= from &&
      Math.abs(r.distanceM - current.distanceM) <= current.distanceM * COMPARABLE_DISTANCE_TOLERANCE &&
      efficiencyFactor(paceOf(r), r.avgHeartRateBpm) !== null,
  );
  if (peers.length < MIN_COMPARABLE_RUNS) return null;
  const cmp = compareEfficiency(
    { paceSPerKm: median(peers.map(paceOf)), heartRateBpm: median(peers.map((r) => r.avgHeartRateBpm)) },
    { paceSPerKm: curPace, heartRateBpm: current.avgHeartRateBpm },
  );
  if (!cmp) return null;
  const c = cmp.changePercent;
  return { n: peers.length, changePercent: c, kind: Math.abs(c) <= EF_SIMILAR_BAND_PERCENT ? "similar" : c > 0 ? "higher" : "lower" };
}

function windowStart(date: string, days: number): string {
  return addDays(date, -days);
}
