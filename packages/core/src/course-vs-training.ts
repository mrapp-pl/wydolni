// Race course vs recent training (#2222): how hilly the race course is (m climbed per km) next to the user's own runs
// of the last weeks. Facts only, no verdict. Strava rows are left out, as in the other race-hub calculations.
import { climbPerKm, isRunLike, type ActivitySport } from "./activity-model";
import { addDays } from "./calendar";

export const COURSE_VS_TRAINING = {
  /** look-back window ending today (weeks) */
  weeks: 8,
  /** runs with elevation data needed before the comparison is shown */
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
  /** course m/km (0.1) */
  coursePerKm: number;
  /** total climb / total km of the counted runs (0.1) */
  avgPerKm: number;
  /** hilliest single counted run (0.1) */
  maxPerKm: number;
  runs: number;
}

/** null without a course climb, or with fewer than `minRuns` runs with elevation data in the window. */
export function courseVsTrainingClimb(
  course: { distanceKm: number; gainM: number | null | undefined },
  runs: readonly ClimbRun[],
  today: string,
): CourseVsTraining | null {
  const coursePerKm = climbPerKm(course.gainM, course.distanceKm * 1000);
  if (coursePerKm === null) return null;
  const from = addDays(today, -7 * COURSE_VS_TRAINING.weeks);
  const counted = runs.flatMap((r) => {
    if (r.source === "strava" || r.date <= from || r.date > today) return [];
    if (r.sport !== undefined && !isRunLike(r.sport)) return [];
    const perKm = climbPerKm(r.elevationGainM, r.distanceKm * 1000);
    return perKm === null ? [] : [{ perKm, gainM: r.elevationGainM as number, distanceKm: r.distanceKm }];
  });
  if (counted.length < COURSE_VS_TRAINING.minRuns) return null;
  const totalGain = counted.reduce((s, r) => s + r.gainM, 0);
  const totalKm = counted.reduce((s, r) => s + r.distanceKm, 0);
  const avgPerKm = climbPerKm(totalGain, totalKm * 1000);
  if (avgPerKm === null) return null;
  return { coursePerKm, avgPerKm, maxPerKm: Math.max(...counted.map((r) => r.perKm)), runs: counted.length };
}
