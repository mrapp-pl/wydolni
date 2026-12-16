import { warsawHour } from "./activity-model";
import { mealTypeForHour } from "./meals";

export type HabitMealType = ReturnType<typeof mealTypeForHour>;

/** A logged meal reduced to what the habit learner needs: its type and when it was eaten (or logged). */
export interface MealTimeSample<T extends string = HabitMealType> {
  meal_type: T;
  /** ISO timestamp of the meal (`eaten_at`, else `created_at`). */
  at: string;
  /** true when `at` is the stored eating time (`eaten_at`), false when it is only when the meal was logged (#2206). */
  exact?: boolean;
  /** the meal's local day YYYY-MM-DD (#2206: tells a back-filled entry from one logged on the day) */
  day?: string;
}

/** Fewer meals than this and the user's own pattern is too thin — use the clock rule. */
export const MIN_HABIT_MEALS = 10;
/** An hour is only learned when at least this many meals fall into it. */
export const MIN_HABIT_MEALS_PER_HOUR = 2;

/**
 * Default meal type for `hour` (Europe/Warsaw, 0–23) learned from the user's own recent meals.
 * For each hour the most common logged type wins when it has at least `MIN_HABIT_MEALS_PER_HOUR` meals and is
 * strictly ahead of every other type; ties, thin hours and thin history fall back to `mealTypeForHour`.
 * Pure and deterministic; computed on the fly, nothing is stored.
 */
export function learnedMealTypeForHour<T extends string>(hour: number, samples: readonly MealTimeSample<T>[]): T | HabitMealType {
  const fallback = mealTypeForHour(hour);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return fallback;
  const counts = new Map<T, number>();
  let valid = 0;
  for (const s of samples) {
    const h = warsawHour(new Date(s.at));
    if (h === null) continue;
    valid++;
    if (h === hour) counts.set(s.meal_type, (counts.get(s.meal_type) ?? 0) + 1);
  }
  if (valid < MIN_HABIT_MEALS) return fallback;
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  if (!top || top[1] < MIN_HABIT_MEALS_PER_HOUR) return fallback;
  if (ranked[1] && ranked[1][1] === top[1]) return fallback;
  return top[0];
}
