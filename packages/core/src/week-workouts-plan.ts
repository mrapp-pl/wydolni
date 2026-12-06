// A week of planned workouts, mapped to structured workouts (no FIT encoding here).
// Safe for the browser: it does not import the FIT SDK (licence clause 2c keeps the SDK on the server).
// `week-workouts-fit.ts` encodes the result on the server; the plan screen sends each workout to `/api/workouts/fit`.

import { isValidWorkout, workoutFromPlanDay, type PlanDayWorkoutInput, type Workout } from "./workout";
import { slugify } from "./race-file-builder";

export interface WeekPlanDay extends PlanDayWorkoutInput {
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  /** Race day: the race is not a structured workout. */
  isRace?: boolean;
}

export type SkipReason = "rest" | "race" | "unstructured" | "invalid-date" | "invalid-workout";

export interface WeekWorkoutItem {
  date: string;
  /** ASCII-safe, unique file name, e.g. `2026-12-07-e8-easy-run.fit`. */
  filename: string;
  /** The workout with the day prefixed to its name (`12-07 …`). */
  workout: Workout;
}

export interface WeekWorkoutsPlan {
  items: WeekWorkoutItem[];
  skipped: { date: string; reason: SkipReason }[];
}

export const MAX_WEEK_DAYS = 31;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(date: string): boolean {
  if (!DATE.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(date);
}

function filenameFor(date: string, name: string, used: Set<string>): string {
  const base = `${date}-${slugify(name).slice(0, 40) || "run"}`.replace(/-+$/, "");
  let candidate = `${base}.fit`;
  for (let n = 2; used.has(candidate); n++) candidate = `${base}-${n}.fit`;
  used.add(candidate);
  return candidate;
}

/**
 * One workout per structured plan day. Rest days, race days and days without a structured workout
 * are skipped with a reason. Day order is kept; at most `MAX_WEEK_DAYS` days are processed.
 */
export function planWeekWorkouts(days: readonly WeekPlanDay[]): WeekWorkoutsPlan {
  const items: WeekWorkoutItem[] = [];
  const skipped: WeekWorkoutsPlan["skipped"] = [];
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
    items.push({
      date: day.date,
      filename: filenameFor(day.date, workout.name, used),
      workout: { ...workout, name: `${day.date.slice(5)} ${workout.name}` },
    });
  }
  return { items, skipped };
}
