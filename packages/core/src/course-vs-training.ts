// Race course vs recent training (#2222): how hilly the course is (metres up per km) next to the user's own outdoor runs
// of the last weeks. Facts only, no verdict. Definitions of climb per km and "no height data" come from `climb.ts`.
// Strava rows are left out, as in the other race-page calculations.
import type { ActivitySport } from "./activity-model";
import { addDays } from "./calendar";
import { activityClimbPerKm, averageClimbPerKm, climbPerKm } from "./climb";

export const COURSE_VS_TRAINING = {
  /** look-back window ending today (weeks) */
  weeks: 8,
  /** runs with height data needed before the comparison is shown */
  minRuns: 3,
} as const;

export interface ClimbRun {
  /** local day YYYY-MM-DD */
  date: string;
  distanceKm: number;
  elevationGainM?: number | null;
  sport?: ActivitySport;
  source?: string | null;
}

export interface CourseVsTraining {
  /** course, whole m/km */
  coursePerKm: number;
  /** total climb / total km of the counted runs, whole m/km */
  avgPerKm: number;
  /** hilliest single counted run, whole m/km */
  maxPerKm: number;
  runs: number;
}

/** Null without a course climb (0 = not known), or with fewer than `minRuns` outdoor runs with height data in the window. */
export function courseVsTrainingClimb(
  course: { distanceKm: number; gainM: number | null | undefined },
  runs: readonly ClimbRun[],
  today: string,
): CourseVsTraining | null {
  const coursePerKm = course.gainM ? climbPerKm(course.gainM, course.distanceKm * 1000) : null;
  if (coursePerKm === null) return null;
  const from = addDays(today, -7 * COURSE_VS_TRAINING.weeks);
  const rows = runs
    .filter((r) => r.source !== "strava" && r.date > from && r.date <= today && (r.sport === "run" || r.sport === "trail_run"))
    .map((r) => ({ sport: r.sport, distance_m: r.distanceKm * 1000, elevation_gain_m: r.elevationGainM }));
  const avgPerKm = averageClimbPerKm(rows, COURSE_VS_TRAINING.minRuns);
  if (avgPerKm === null) return null;
  const perKm = rows.flatMap((r) => activityClimbPerKm(r) ?? []);
  return { coursePerKm, avgPerKm, maxPerKm: Math.max(...perKm), runs: perKm.length };
}
