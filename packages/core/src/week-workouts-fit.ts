// A week of planned workouts as FIT files (and one ZIP) for the watch.
// Server-only, like `workout-fit.ts` (it pulls in the FIT SDK). Paces and zones come from `workoutFromPlanDay`;
// nothing is computed by hand here.

import { encodeWorkoutFit } from "./workout-fit";
import { planWeekWorkouts, type SkipReason, type WeekPlanDay } from "./week-workouts-plan";
import { writeZip, type ZipFileInput } from "./zip-store";

export { MAX_WEEK_DAYS, type SkipReason, type WeekPlanDay } from "./week-workouts-plan";

export interface WeekWorkoutFile {
  filename: string;
  bytes: Uint8Array;
}

export interface WeekWorkoutsFit {
  files: WeekWorkoutFile[];
  skipped: { date: string; reason: SkipReason }[];
}

/** One FIT workout per structured plan day (see `planWeekWorkouts` for the mapping and skip reasons). */
export function weekWorkoutsFit(days: readonly WeekPlanDay[]): WeekWorkoutsFit {
  const { items, skipped } = planWeekWorkouts(days);
  const files = items.map((item) => ({
    filename: item.filename,
    bytes: encodeWorkoutFit(item.workout, { timeCreated: new Date(`${item.date}T00:00:00Z`) }),
  }));
  return { files, skipped };
}

/** The week's FIT files in one stored ZIP (deterministic: timestamp is the first workout's day). */
export function weekWorkoutsZip(result: WeekWorkoutsFit, modified: Date): Uint8Array | null {
  if (result.files.length === 0) return null;
  const entries: ZipFileInput[] = result.files.map((f) => ({ name: f.filename, bytes: f.bytes }));
  return writeZip(entries, { modified });
}
