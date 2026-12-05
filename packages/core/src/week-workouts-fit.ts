// A week of planned workouts as FIT files (and one ZIP) for the watch.
// Server-only, like `workout-fit.ts` (it pulls in the FIT SDK). Paces and zones come from `workoutFromPlanDay`;
// nothing is computed by hand here.

import { encodeWorkoutFit } from "./workout-fit";
import { workoutFromPlanDay, isValidWorkout, type PlanDayWorkoutInput } from "./workout";
import { slugify } from "./race-file-builder";
import { writeZip, type ZipFileInput } from "./zip-store";

export interface WeekPlanDay extends PlanDayWorkoutInput {
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  /** Race day: the race is not a structured workout. */
  isRace?: boolean;
}

export type SkipReason = "rest" | "race" | "unstructured" | "invalid-date" | "invalid-workout";

export interface WeekWorkoutFile {
  filename: string;
  bytes: Uint8Array;
}

export interface WeekWorkoutsFit {
  files: WeekWorkoutFile[];
  skipped: { date: string; reason: SkipReason }[];
}

export const MAX_WEEK_DAYS = 31;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(date: string): boolean {
  if (!DATE.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(date);
}

/** ASCII-safe, unique file name: `2026-12-07-e8-easy-run.fit`; a numeric suffix resolves clashes. */
function filenameFor(date: string, name: string, used: Set<string>): string {
  const base = `${date}-${slugify(name).slice(0, 40) || "run"}`.replace(/-+$/, "");
  let candidate = `${base}.fit`;
  for (let n = 2; used.has(candidate); n++) candidate = `${base}-${n}.fit`;
  used.add(candidate);
  return candidate;
}

/**
 * One FIT workout per structured plan day. Rest days, race days and days without a structured workout
 * are skipped with a reason. Day order is kept; at most `MAX_WEEK_DAYS` days are processed.
 */
export function weekWorkoutsFit(days: readonly WeekPlanDay[]): WeekWorkoutsFit {
  const files: WeekWorkoutFile[] = [];
  const skipped: WeekWorkoutsFit["skipped"] = [];
  const used = new Set<string>();
  for (const day of days.slice(0, MAX_WEEK_DAYS)) {
    if (!validDate(day.date)) {
      skipped.push({ date: day.date, reason: "invalid-date" });
      continue;
    }
    if (day.isRace) {
      skipped.push({ date: day.date, reason: "race" });
      continue;
    }
    const workout = workoutFromPlanDay(day);
    if (!workout) {
      skipped.push({ date: day.date, reason: day.distanceKm > 0 || day.unitCode ? "unstructured" : "rest" });
      continue;
    }
    if (!isValidWorkout(workout)) {
      skipped.push({ date: day.date, reason: "invalid-workout" });
      continue;
    }
    const named = { ...workout, name: `${day.date.slice(5)} ${workout.name}` };
    files.push({
      filename: filenameFor(day.date, workout.name, used),
      bytes: encodeWorkoutFit(named, { timeCreated: new Date(`${day.date}T00:00:00Z`) }),
    });
  }
  return { files, skipped };
}

/** The week's FIT files in one stored ZIP (deterministic: timestamp is the first workout's day). */
export function weekWorkoutsZip(result: WeekWorkoutsFit, modified: Date): Uint8Array | null {
  if (result.files.length === 0) return null;
  const entries: ZipFileInput[] = result.files.map((f) => ({ name: f.filename, bytes: f.bytes }));
  return writeZip(entries, { modified });
}
