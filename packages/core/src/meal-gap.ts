// Longest gap between meals on one day (#2213): a plain fact for the day's timeline, never advice. Pure.
import { mealMinutesOnDay } from "./eating-window";

/** Fewer timed meals than this on the day → no line. */
export const MEAL_GAP_MIN_MEALS = 3;

export interface LongestMealGap {
  /** real elapsed minutes between the two meals (correct across a DST change) */
  minutes: number;
  /** minutes after the day's midnight of the meal before and after the gap (may exceed 1440 for a meal after midnight) */
  fromMin: number;
  toMin: number;
}

/**
 * The longest gap between consecutive meals of `day`, from the eating time (`eaten_at`) only — meals without one,
 * or eaten outside the day (see `mealMinutesOnDay`), are ignored; the save time is never guessed. The night before
 * the first meal is not a gap. Null with fewer than `MEAL_GAP_MIN_MEALS` timed meals.
 */
export function longestMealGap(meals: readonly { eaten_at: string | null }[], day: string): LongestMealGap | null {
  const timed = meals
    .map((m) => {
      const minutes = mealMinutesOnDay(day, m.eaten_at);
      return minutes === null ? null : { minutes, at: Date.parse(m.eaten_at as string) };
    })
    .filter((x): x is { minutes: number; at: number } => x !== null)
    .sort((a, b) => a.at - b.at);
  if (timed.length < MEAL_GAP_MIN_MEALS) return null;
  let best: LongestMealGap | null = null;
  for (let i = 1; i < timed.length; i++) {
    const prev = timed[i - 1]!;
    const next = timed[i]!;
    const minutes = Math.round((next.at - prev.at) / 60_000);
    if (minutes > 0 && (best === null || minutes > best.minutes)) best = { minutes, fromMin: prev.minutes, toMin: next.minutes };
  }
  return best;
}
