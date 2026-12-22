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

/** Rules of the 8-week trends from easy runs. */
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

export interface EasyRunSignals {
  /** catalog category of the logged unit ("E" = easy), when known */
  unitCategory?: string | null;
  rpe?: number | null;
  avgHeartRateBpm?: number | null;
}

/**
 * Was the run easy? The first signal that is known decides: the logged workout type, then the user's rating, then the
 * average heart rate against the top of the easy zone (`easyMaxHr`). Null = no signal, so we do not know.
 */
export function easyRunOf(run: EasyRunSignals, easyMaxHr?: number | null): boolean | null {
  if (run.unitCategory) return run.unitCategory === "E";
  if (typeof run.rpe === "number" && run.rpe >= 1 && run.rpe <= 10) return run.rpe <= EF_TREND.maxEasyRpe;
  if (typeof easyMaxHr === "number" && typeof run.avgHeartRateBpm === "number" && run.avgHeartRateBpm > 0) return run.avgHeartRateBpm <= easyMaxHr;
  return null;
}

export interface EfficiencyTrendRun extends EasyRunSignals {
  /** local date, YYYY-MM-DD */
  date: string;
  distanceM: number;
  durationS: number;
  avgHeartRateBpm: number | null;
  /** `strava` = never analysed */
  source?: string | null;
  /** treadmill distance is uncalibrated and trails are hilly: both would look like a change in fitness */
  sport?: string | null;
}

/** What was measured in the usable easy runs at one end of the block (medians). */
export interface EasyRunsMeasured {
  paceSecPerKm: number;
  heartRateBpm: number;
  runs: number;
}

export interface EfficiencyTrend {
  /** the first and the last `edgeWeeks` weeks that have a run */
  first: EasyRunsMeasured;
  last: EasyRunsMeasured;
  /** oldest first; `ef` = weekly median EF of the usable easy runs, null for a week without one */
  weeks: { weekStart: string; ef: number | null; runs: number }[];
  /** usable easy runs in the whole block */
  runs: number;
  /**
   * Speed per heartbeat of `last` vs `first` in whole percent (positive = more), from exactly the shown pace and heart
   * rate. Null when there is nothing clear to say: the change is small, or pace and heart rate do not agree (faster but
   * at a higher heart rate). The UI then shows only the two measurements.
   */
  change: { kind: "higher" | "lower"; percent: number } | null;
}

/** Runs both easy-run trends may look at: own easy runs of the block, road or track, from 20 minutes. */
export function easyBlockRuns<T extends EasyRunSignals & Pick<EfficiencyTrendRun, "date" | "durationS" | "source" | "sport">>(
  runs: readonly T[],
  today: string,
  easyMaxHr?: number | null,
): T[] {
  const firstMonday = addDays(startOfWeek(today), -7 * (EF_TREND.weeks - 1));
  return runs.filter(
    (r) =>
      r.date >= firstMonday &&
      r.date <= today &&
      r.source !== "strava" &&
      r.sport !== "treadmill" &&
      r.sport !== "trail_run" &&
      r.durationS >= EF_TREND.minDurationS &&
      easyRunOf(r, easyMaxHr) === true,
  );
}

export interface EasyBlock {
  /** oldest first; median of the week's values, null for a week without a run */
  weeks: { weekStart: string; value: number | null; runs: number }[];
  runs: number;
  /** medians of the first and of the last `edgeWeeks` weeks that have a value */
  first: number;
  last: number;
}

/** Weekly medians over the block and its two ends; null with fewer than `minWeeks` weeks that have a value. */
export function easyBlock(values: readonly { date: string; value: number }[], today: string): EasyBlock | null {
  const T = EF_TREND;
  const firstMonday = addDays(startOfWeek(today), -7 * (T.weeks - 1));
  const weeks = Array.from({ length: T.weeks }, (_, i) => {
    const weekStart = addDays(firstMonday, i * 7);
    const end = addDays(weekStart, 6);
    const inWeek = values.filter((v) => v.date >= weekStart && v.date <= end).map((v) => v.value);
    return { weekStart, value: inWeek.length > 0 ? median(inWeek) : null, runs: inWeek.length };
  });
  const known = weeks.flatMap((w) => (w.value === null ? [] : [w.value]));
  if (known.length < T.minWeeks) return null;
  return {
    weeks,
    runs: weeks.reduce((sum, w) => sum + w.runs, 0),
    first: median(known.slice(0, T.edgeWeeks)),
    last: median(known.slice(-T.edgeWeeks)),
  };
}

function efficiencyChange(first: EasyRunsMeasured, last: EasyRunsMeasured): EfficiencyTrend["change"] {
  const percent = (first.paceSecPerKm * first.heartRateBpm * 100) / (last.paceSecPerKm * last.heartRateBpm) - 100;
  if (Math.abs(percent) <= EF_SIMILAR_BAND_PERCENT) return null;
  const pace = first.paceSecPerKm - last.paceSecPerKm; // positive = faster now
  const pulse = first.heartRateBpm - last.heartRateBpm; // positive = lower now
  if (pace >= 0 && pulse >= 0) return { kind: "higher", percent: Math.round(percent) };
  if (pace <= 0 && pulse <= 0) return { kind: "lower", percent: Math.round(percent) };
  return null;
}

/**
 * Easy runs with heart rate over the 8 weeks ending with the week of `today`: median pace and heart rate in the first
 * and the last 3 weeks that have a run, and the change between those two measurements. Null with thin data. Description
 * only: heat, hills and fatigue move the numbers too.
 */
export function efficiencyTrend(runs: readonly EfficiencyTrendRun[], today: string, easyMaxHr?: number | null): EfficiencyTrend | null {
  const values = easyBlockRuns(runs, today, easyMaxHr).flatMap((r) => {
    const pace = r.distanceM > 0 ? (r.durationS / r.distanceM) * 1000 : NaN;
    if (r.avgHeartRateBpm === null || efficiencyFactor(pace, r.avgHeartRateBpm) === null) return [];
    return [{ date: r.date, value: 60000 / pace / r.avgHeartRateBpm, pace, hr: r.avgHeartRateBpm }];
  });
  const block = easyBlock(values, today);
  if (!block) return null;
  const usable = block.weeks.filter((w) => w.value !== null).map((w) => w.weekStart);
  const measured = (weekStarts: readonly string[]): EasyRunsMeasured => {
    const inWeeks = values.filter((v) => weekStarts.includes(startOfWeek(v.date)));
    return { paceSecPerKm: Math.round(median(inWeeks.map((v) => v.pace))), heartRateBpm: Math.round(median(inWeeks.map((v) => v.hr))), runs: inWeeks.length };
  };
  const first = measured(usable.slice(0, EF_TREND.edgeWeeks));
  const last = measured(usable.slice(-EF_TREND.edgeWeeks));
  return {
    weeks: block.weeks.map((w) => ({ weekStart: w.weekStart, ef: w.value === null ? null : round2(w.value), runs: w.runs })),
    first,
    last,
    runs: block.runs,
    change: efficiencyChange(first, last),
  };
}
