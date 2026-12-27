// Meal time in the everyday paths (#2203, #2206, #2208, #2217, #2239): what the "Godzina" field shows, the list row title,
// the usual time of a meal type and the time of a copied meal. Shared by web and phone; pure, nothing is stored.
// Conversions stay in eating-window.ts (`parseMealTime`, `mealTimeToIso`, `mealTimeInputOf`), always Europe/Warsaw:
// a time never changes the day a meal belongs to. Import: "@wydolni/core/meal-time".

import { warsawDateTimeToIso, warsawLocalTime } from "./activity-model";
import { addDays } from "./calendar";
import { defaultMealTimeInput, mealMinutesOnDay, mealTimeInputOf, mealTimeToIso } from "./eating-window";
import type { MealTimeSample } from "./meal-type-habits";
import { clockAt } from "./race-day";

/** Usual time of a meal type: fewest own meals needed and the rounding step (minutes). */
export const USUAL_MEAL_TIME = { minSamples: 3, stepMin: 5 } as const;

const MINUTES_PER_DAY = 1440;

/**
 * The user's usual time ("HH:MM") for `mealType`: the median of their own meals of that type, rounded to 5 minutes; ""
 * with fewer than 3. Only samples with `minutes` count, i.e. meals with a real eating time: the save time is never used,
 * because breakfasts logged in the evening would make 21:00 the usual breakfast time. Callers pass the last 30 days.
 */
export function usualMealTime<T extends string>(samples: readonly MealTimeSample<T>[], mealType: T): string {
  const minutes = samples.flatMap((s) => (s.meal_type === mealType && s.minutes != null ? [s.minutes] : [])).sort((a, b) => a - b);
  if (minutes.length < USUAL_MEAL_TIME.minSamples) return "";
  const mid = Math.floor(minutes.length / 2);
  const median = minutes.length % 2 === 1 ? minutes[mid]! : (minutes[mid - 1]! + minutes[mid]!) / 2;
  // Usually after midnight: the field means a time on the meal's own day, so there is nothing right to suggest.
  if (median >= MINUTES_PER_DAY) return "";
  const step = USUAL_MEAL_TIME.stepMin;
  // 23:58 rounds down to 23:55, never to 00:00 of the same day (that would be the morning).
  return clockAt(Math.min(Math.round(median / step) * step, MINUTES_PER_DAY - step)).time;
}

export interface MealTimeFieldState {
  /** what the field shows, "HH:MM" or "" */
  text: string;
  /** where the text comes from; "usual" shows the "typowa pora" hint, "now" marks the "Teraz" button */
  source: "edited" | "now" | "usual" | "none";
}

/**
 * The "Godzina" field of the add form. `edited` is what the user set (`""` = "Bez godziny", `null` = not touched). An
 * untouched field follows the clock when logging for today, so a form left open since morning still saves the right
 * time; for another day it shows the usual time of the chosen meal type, or stays empty.
 */
export function mealTimeFieldState(input: { day: string; edited: string | null; usual?: string; now?: Date }): MealTimeFieldState {
  if (input.edited !== null) return { text: input.edited, source: "edited" };
  const now = defaultMealTimeInput(input.day, input.now ?? new Date());
  if (now !== "") return { text: now, source: "now" };
  const usual = input.usual ?? "";
  return usual === "" ? { text: "", source: "none" } : { text: usual, source: "usual" };
}

/** Eating time of a one-tap add (template, "Jak ostatnio"): now when `day` is today in Warsaw, null for another day. */
export function eatenNowIso(day: string, now: Date = new Date()): string | null {
  return mealTimeToIso(day, defaultMealTimeInput(day, now));
}

/**
 * Eating time of a copy: the same Warsaw clock time on `toDay`, also across a DST change (7:30 stays 7:30). A meal eaten
 * after midnight but logged for `fromDay` stays after midnight of `toDay`. No (usable) time → null.
 */
export function copiedMealTime(fromDay: string, toDay: string, eatenAt: string | null): string | null {
  const minutes = mealMinutesOnDay(fromDay, eatenAt);
  if (minutes === null || eatenAt === null) return null;
  return warsawDateTimeToIso(minutes >= MINUTES_PER_DAY ? addDays(toDay, 1) : toDay, warsawLocalTime(eatenAt));
}

/** Row title in the meal list: "07:30 · Owsianka" when the meal has a time on its own day, else just the name. */
export function mealRowTitle(meal: { day: string; name: string; eaten_at: string | null }): string {
  const time = mealTimeInputOf(meal.day, meal.eaten_at);
  return time === "" ? meal.name : `${time} · ${meal.name}`;
}
