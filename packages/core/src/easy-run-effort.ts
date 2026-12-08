// "Do easy runs feel harder?": compares the user's own RPE on the last few easy runs with the same kind of runs in the
// previous weeks. Neutral, display-only guidance; never a diagnosis and never a rest recommendation from this one signal.
// Pure rules over logged runs; runs from Strava (`source = "strava"`) are never used. Dates are local YYYY-MM-DD.

import { addDays } from "./local-day";

export const EASY_RUN_EFFORT = {
  /** the most recent rated easy runs that form the "recent" group */
  recentRuns: 3,
  /** the baseline window before the recent runs, in days (6 weeks) */
  baselineDays: 42,
  /** baseline rated easy runs needed */
  minBaselineRuns: 4,
  /** baseline runs count only when their pace is within this fraction of the recent mean pace */
  paceTolerance: 0.1,
  /** the mean RPE must differ by at least this much to be called easier / harder */
  minDiff: 1,
  /** shorter runs are too noisy to compare */
  minDurationS: 15 * 60,
} as const;

export interface EffortRun {
  date: string;
  /** 1–10 integer; anything else is ignored */
  rpe: number | null | undefined;
  /** easy run (catalog category E); other runs are never compared */
  easy: boolean;
  distanceKm: number;
  durationS: number;
  source?: string | null;
}

export type EasyRunEffortKind = "harder" | "easier" | "same";

export interface EasyRunEffort {
  kind: EasyRunEffortKind;
  recentAvg: number;
  baselineAvg: number;
  recentRuns: number;
  baselineRuns: number;
  /** recent minus baseline, rounded to 0.1 (signed) */
  diff: number;
}

const usable = (r: EffortRun): boolean =>
  r.easy &&
  r.source !== "strava" &&
  typeof r.rpe === "number" &&
  Number.isInteger(r.rpe) &&
  r.rpe >= 1 &&
  r.rpe <= 10 &&
  Number.isFinite(r.distanceKm) &&
  r.distanceKm > 0 &&
  Number.isFinite(r.durationS) &&
  r.durationS >= EASY_RUN_EFFORT.minDurationS;

const paceSPerKm = (r: EffortRun): number => r.durationS / r.distanceKm;
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * Mean RPE of the last `recentRuns` rated easy runs vs the mean RPE of earlier rated easy runs from the previous
 * `baselineDays` days that were run at a similar pace (within `paceTolerance` of the recent mean pace). Symmetric:
 * a difference of at least `minDiff` either way is "harder" / "easier", smaller is "same". Null (silent) with fewer
 * than `recentRuns` rated easy runs, fewer than `minBaselineRuns` comparable baseline runs, or no valid data.
 * Runs after `today` are ignored.
 */
export function easyRunEffort(runs: readonly EffortRun[], today: string): EasyRunEffort | null {
  const R = EASY_RUN_EFFORT;
  const rated = runs.filter((r) => usable(r) && r.date <= today).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (rated.length < R.recentRuns) return null;
  const recent = rated.slice(-R.recentRuns);
  const first = recent[0] as EffortRun;
  const recentPace = mean(recent.map(paceSPerKm));
  const from = addDays(first.date, -R.baselineDays);
  const baseline = rated
    .slice(0, rated.length - R.recentRuns)
    .filter((r) => r.date >= from && r.date < first.date && Math.abs(paceSPerKm(r) / recentPace - 1) <= R.paceTolerance);
  if (baseline.length < R.minBaselineRuns) return null;
  const recentAvg = mean(recent.map((r) => r.rpe as number));
  const baselineAvg = mean(baseline.map((r) => r.rpe as number));
  const diff = round1(recentAvg - baselineAvg);
  const kind: EasyRunEffortKind = diff >= R.minDiff - 1e-9 ? "harder" : diff <= -R.minDiff + 1e-9 ? "easier" : "same";
  return { kind, recentAvg: round1(recentAvg), baselineAvg: round1(baselineAvg), recentRuns: recent.length, baselineRuns: baseline.length, diff };
}
