// Efficiency factor (EF): running speed per heartbeat = speed [m/min] / average heart rate [bpm].
// A higher EF at a similar effort means more speed for the same heart rate. Two runs can be compared.

import { addDays, startOfWeek } from "./calendar";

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

// ── Aerobic efficiency over a training block (#2147) ───────────────────────────

/** Rules of the 8-week efficiency trend from easy runs. */
export const EF_TREND = {
  weeks: 8,
  /** weeks with at least one usable easy run needed before anything is shown */
  minWeeks: 6,
  /** easy runs shorter than this are ignored (warm-up heart rate distorts short runs) */
  minDurationS: 1200,
  /** an untagged run counts as easy with RPE at or below this */
  maxEasyRpe: 4,
  /** weeks compared at each end of the block */
  edgeWeeks: 3,
} as const;

export interface EfficiencyTrendRun {
  /** local date, YYYY-MM-DD */
  date: string;
  distanceM: number;
  durationS: number;
  avgHeartRateBpm: number | null;
  rpe?: number | null;
  /** catalog category of the logged unit ("E" = easy), when known */
  unitCategory?: string | null;
}

export interface EfficiencyTrend {
  /** oldest first; `ef` = weekly median EF of the usable easy runs, null for a week without one */
  weeks: { weekStart: string; ef: number | null; runs: number }[];
  /** last `edgeWeeks` usable weeks vs the first ones, percent, 0.1 (positive = more speed per heartbeat) */
  changePercent: number;
  kind: "higher" | "lower" | "similar";
}

/** Easy run: catalog category E, or (untagged) RPE at or below `EF_TREND.maxEasyRpe`. Unknown intensity is not easy. */
export function isEasyForEfficiency(run: Pick<EfficiencyTrendRun, "rpe" | "unitCategory">): boolean {
  if (run.unitCategory) return run.unitCategory === "E";
  return typeof run.rpe === "number" && Number.isFinite(run.rpe) && run.rpe >= 1 && run.rpe <= EF_TREND.maxEasyRpe;
}

/**
 * Weekly median efficiency factor of easy runs (with heart rate, ≥ 20 min) over the `weeks` weeks ending with the week
 * of `today`, and the change between the first and the last `edgeWeeks` weeks that have a value (raw speed per
 * heartbeat, so rounding does not distort it). Null with fewer than `minWeeks` usable weeks. Description only:
 * heat, hills and fatigue move the number too.
 */
export function efficiencyTrend(runs: readonly EfficiencyTrendRun[], today: string, weeks: number = EF_TREND.weeks): EfficiencyTrend | null {
  const T = EF_TREND;
  const firstMonday = addDays(startOfWeek(today), -7 * (weeks - 1));
  const raw = (r: EfficiencyTrendRun) => 60000 / ((r.durationS / r.distanceM) * 1000) / (r.avgHeartRateBpm as number);
  const usable = runs.filter(
    (r) =>
      r.date >= firstMonday &&
      r.date <= today &&
      r.durationS >= T.minDurationS &&
      r.distanceM > 0 &&
      r.avgHeartRateBpm !== null &&
      isEasyForEfficiency(r) &&
      efficiencyFactor((r.durationS / r.distanceM) * 1000, r.avgHeartRateBpm) !== null,
  );
  const rows = Array.from({ length: weeks }, (_, i) => {
    const weekStart = addDays(firstMonday, i * 7);
    const end = addDays(weekStart, 6);
    const inWeek = usable.filter((r) => r.date >= weekStart && r.date <= end).map(raw);
    return { weekStart, raw: inWeek.length > 0 ? median(inWeek) : null, runs: inWeek.length };
  });
  const valued = rows.filter((w): w is { weekStart: string; raw: number; runs: number } => w.raw !== null);
  if (valued.length < T.minWeeks) return null;
  const n = Math.min(T.edgeWeeks, Math.floor(valued.length / 2));
  const first = median(valued.slice(0, n).map((w) => w.raw));
  const last = median(valued.slice(-n).map((w) => w.raw));
  const changePercent = Math.round((last / first - 1) * 1000) / 10;
  return {
    weeks: rows.map((w) => ({ weekStart: w.weekStart, ef: w.raw === null ? null : round2(w.raw), runs: w.runs })),
    changePercent,
    kind: Math.abs(changePercent) <= EF_SIMILAR_BAND_PERCENT ? "similar" : changePercent > 0 ? "higher" : "lower",
  };
}
