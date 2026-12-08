// "Compare shoes": per pair, the median pace, median heart rate and mean efficiency factor over comparable runs of the
// user's own journal. An observation, not proof (weather, route and fatigue differ). Pure rules, no I/O, no new data.
// Runs from Strava (`source = "strava"`) are never used.

import { efficiencyFactor } from "./efficiency-factor";

export const SHOE_COMPARE = {
  /** runs per pair needed before any number is shown */
  minRuns: 5,
  /** only runs of a comparable length: very short and very long runs differ in pace and heart rate for other reasons */
  minKm: 4,
  maxKm: 16,
  minDurationS: 15 * 60,
  /** runs with a heart rate needed for the HR and efficiency columns */
  minRunsWithHr: 3,
} as const;

export interface ShoeCompareRun {
  shoeId: string | null | undefined;
  /** only `run` and `treadmill` are compared; other sports are ignored */
  sport: string;
  distanceKm: number;
  durationS: number;
  avgHr?: number | null;
  source?: string | null;
}

const COMPARABLE_SPORTS: ReadonlySet<string> = new Set(["run", "treadmill"]);

export interface ShoeCompareRow {
  shoeId: string;
  /** comparable runs used (after the filters above) */
  runs: number;
  /** all comparable-length distance in km */
  distanceKm: number;
  /** median pace in s/km, rounded; null with fewer than `minRuns` runs */
  medianPaceSPerKm: number | null;
  /** median average heart rate; null with fewer than `minRunsWithHr` runs that have one (or fewer than `minRuns` runs) */
  medianHr: number | null;
  /** mean efficiency factor (see efficiency-factor.ts) over runs with a heart rate; same silence rule as `medianHr` */
  efficiency: number | null;
  /** fewer than `minRuns` comparable runs: show "not enough data" instead of numbers */
  enough: boolean;
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
};

const comparable = (r: ShoeCompareRun): boolean =>
  typeof r.shoeId === "string" &&
  r.shoeId !== "" &&
  COMPARABLE_SPORTS.has(r.sport) &&
  r.source !== "strava" &&
  Number.isFinite(r.distanceKm) &&
  r.distanceKm >= SHOE_COMPARE.minKm &&
  r.distanceKm <= SHOE_COMPARE.maxKm &&
  Number.isFinite(r.durationS) &&
  r.durationS >= SHOE_COMPARE.minDurationS;

/**
 * One row per pair that has at least one comparable run, most runs first (ties by id). Runs without a pair
 * (`shoeId` null), other sports, Strava-sourced, shorter than 4 km or longer than 16 km or under 15 min are ignored.
 * Numbers appear only with `minRuns` runs; heart rate and efficiency need `minRunsWithHr` runs that carry a valid heart rate.
 */
export function compareShoes(runs: readonly ShoeCompareRun[]): ShoeCompareRow[] {
  const byShoe = new Map<string, ShoeCompareRun[]>();
  for (const r of runs) {
    if (!comparable(r)) continue;
    const id = r.shoeId as string;
    byShoe.set(id, [...(byShoe.get(id) ?? []), r]);
  }
  const rows: ShoeCompareRow[] = [];
  for (const [shoeId, list] of byShoe) {
    const enough = list.length >= SHOE_COMPARE.minRuns;
    const paces = list.map((r) => r.durationS / r.distanceKm);
    const withHr = list
      .map((r) => ({ pace: r.durationS / r.distanceKm, hr: r.avgHr }))
      .filter((r): r is { pace: number; hr: number } => typeof r.hr === "number" && efficiencyFactor(r.pace, r.hr) !== null);
    const hrOk = enough && withHr.length >= SHOE_COMPARE.minRunsWithHr;
    const efs = withHr.map((r) => efficiencyFactor(r.pace, r.hr) as number);
    rows.push({
      shoeId,
      runs: list.length,
      distanceKm: Math.round(list.reduce((s, r) => s + r.distanceKm, 0) * 10) / 10,
      medianPaceSPerKm: enough ? Math.round(median(paces)) : null,
      medianHr: hrOk ? Math.round(median(withHr.map((r) => r.hr))) : null,
      efficiency: hrOk ? Math.round((efs.reduce((a, b) => a + b, 0) / efs.length) * 100) / 100 : null,
      enough,
    });
  }
  return rows.sort((a, b) => b.runs - a.runs || (a.shoeId < b.shoeId ? -1 : 1));
}
