// Climb of logged activities: the one definition of "metres up per kilometre" and "hilly" (#2218, #2220, #2221, #2227,
// #2211). The bounds come from `routeGrade`. Pure arithmetic, no verdicts.
//
// What the numbers can and cannot say: a log row does not tell whether the height came from a barometer or from GPS, so
// everything here is approximate and shown in whole metres. A recorded gain of exactly 0 m usually means the device had no
// height data, so rows treat it as unknown, never as "flat". Treadmill, pool and gym sessions have no terrain at all.

import type { ActivitySport } from "./activity-model";
import { addDays } from "./calendar";
import { routeGrade } from "./route-grade";

/** Shorter activities give an accidental number (one bridge on 600 m), so they get none. */
export const CLIMB_MIN_DISTANCE_M = 1000;

/** From this climb per km (inclusive, after rounding to whole metres) an activity counts as hilly. */
export const HILLY_MIN_CLIMB_PER_KM = 15;

/** An average over several activities needs at least this many with height data. */
export const AVERAGE_CLIMB_MIN_RUNS = 3;

const NO_TERRAIN: ReadonlySet<string> = new Set<ActivitySport>(["treadmill", "swim", "strength"]);

export interface ClimbRow {
  sport?: string;
  distance_m?: number | null;
  elevation_gain_m?: number | null;
}

/** Metres of climb per kilometre, whole number. Null without gain or distance, under 1 km and for impossible slopes. */
export function climbPerKm(gainM: number | null | undefined, distanceM: number | null | undefined): number | null {
  if (typeof gainM !== "number" || typeof distanceM !== "number" || !(distanceM >= CLIMB_MIN_DISTANCE_M)) return null;
  const km = distanceM / 1000;
  return routeGrade(km, gainM) ? Math.round(gainM / km) : null;
}

/** `climbPerKm` of a logged activity; null also when it has no terrain (treadmill) or its height was not recorded (0 m). */
export function activityClimbPerKm(row: ClimbRow): number | null {
  if (row.sport !== undefined && NO_TERRAIN.has(row.sport)) return null;
  return row.elevation_gain_m === 0 ? null : climbPerKm(row.elevation_gain_m, row.distance_m);
}

/** True from `HILLY_MIN_CLIMB_PER_KM` up; false without height data. */
export function isHilly(row: ClimbRow): boolean {
  const perKm = activityClimbPerKm(row);
  return perKm !== null && perKm >= HILLY_MIN_CLIMB_PER_KM;
}

/** Total climb ÷ total km over the rows with height data (long runs weigh more); null when fewer than `minRuns` have it. */
export function averageClimbPerKm(rows: readonly ClimbRow[], minRuns = AVERAGE_CLIMB_MIN_RUNS): number | null {
  const known = rows.filter((r) => activityClimbPerKm(r) !== null);
  if (known.length < Math.max(1, minRuns)) return null;
  const sum = (key: "elevation_gain_m" | "distance_m") => known.reduce((s, r) => s + (r[key] ?? 0), 0);
  return climbPerKm(sum("elevation_gain_m"), sum("distance_m"));
}

export interface ClimbTotal {
  /** whole metres, at least 1 */
  gainM: number;
  /** some outdoor distance in the set has no height data, so the real total is higher: show "min." */
  partial: boolean;
}

/** Climb of a set of activities (e.g. a week). Null when none has height data. */
export function climbTotal(rows: readonly ClimbRow[]): ClimbTotal | null {
  let gain = 0;
  let partial = false;
  for (const r of rows) {
    if (r.sport !== undefined && NO_TERRAIN.has(r.sport)) continue;
    const g = r.elevation_gain_m;
    if (typeof g === "number" && Number.isFinite(g) && g > 0) gain += g;
    else if ((r.distance_m ?? 0) >= CLIMB_MIN_DISTANCE_M) partial = true;
  }
  const gainM = Math.round(gain);
  return gainM > 0 ? { gainM, partial } : null;
}

export const CLIMB_VS_USUAL = {
  /** similar length = within this fraction of the run's distance */
  distanceBand: 0.25,
  /** look-back before the run */
  weeks: 12,
  /** comparable runs needed to say anything */
  minRuns: 5,
  /** the usual value is mentioned only from this ratio up, or from its counterpart down */
  highRatio: 1.5,
  lowRatio: 0.5,
  /** and only when the gap is at least this many m/km: 1 vs 3 m/km is a ratio of 3, but only measurement noise */
  minGapPerKm: 5,
} as const;

export interface ClimbHistoryRow extends ClimbRow {
  id: string;
  sport: string;
  local_date: string;
  source?: string;
}

const isOutdoorRun = (r: ClimbHistoryRow) => (r.sport === "run" || r.sport === "trail_run") && r.source !== "strava";

/**
 * The user's usual climb per km on runs of similar length, only when this run clearly differs from it; null for ordinary
 * runs, thin history and Strava rows (not used for our own analyses). Median, so one mountain race does not move it.
 */
export function climbVsUsual(run: ClimbHistoryRow, history: readonly ClimbHistoryRow[]): { perKm: number; usualPerKm: number; runs: number } | null {
  const R = CLIMB_VS_USUAL;
  const perKm = activityClimbPerKm(run);
  const distance = run.distance_m;
  if (perKm === null || !distance || !isOutdoorRun(run)) return null;
  const from = addDays(run.local_date, -7 * R.weeks);
  const values = history
    .filter((r) => r.id !== run.id && isOutdoorRun(r) && r.local_date >= from && r.local_date <= run.local_date)
    .filter((r) => Math.abs((r.distance_m ?? 0) - distance) <= distance * R.distanceBand)
    .flatMap((r) => activityClimbPerKm(r) ?? [])
    .sort((a, b) => a - b);
  if (values.length < R.minRuns) return null;
  const mid = Math.floor(values.length / 2);
  const usualPerKm = Math.round(values.length % 2 ? values[mid]! : (values[mid - 1]! + values[mid]!) / 2);
  if (Math.abs(perKm - usualPerKm) < R.minGapPerKm) return null;
  if (perKm < usualPerKm * R.highRatio && perKm > usualPerKm * R.lowRatio) return null;
  return { perKm, usualPerKm, runs: values.length };
}
