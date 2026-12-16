// Meal time ("Godzina") in the meal forms (issue #2199): the form works with "HH:MM" in Europe/Warsaw, the meal stores
// an ISO instant in `eaten_at`. Conversions reuse the shared Warsaw helpers (`warsawDateTimeToIso`, the same one the
// manual journal entry uses; DST-safe); no `toISOString().slice` on local dates. Import: "@wydolni/core/meal-time".
import { warsawDateTimeToIso, warsawLocalDate, warsawLocalTime } from "./activity-model";
import { addDays, isIsoDate } from "./calendar";
import type { MealTimeSample } from "./meal-type-habits";
import { clockAt, normalizeClockTime, parseClockTime } from "./race-day";

/**
 * "HH:MM" on local day `day` (Europe/Warsaw) → ISO instant. Accepts what the race-day time field accepts ("7:30", "07.30",
 * "0730"). Empty → null (no time). Unreadable → undefined (the form shows an error). A time skipped by the spring DST
 * change (02:00–02:59 on the last Sunday of March) lands one hour later, as a wall clock would show it.
 */
export function mealTimeToIso(day: string, time: string): string | null | undefined {
  if (time.trim() === "") return null;
  const hhmm = normalizeClockTime(time);
  if (hhmm === null || !isIsoDate(day)) return undefined;
  return warsawDateTimeToIso(day, hhmm) ?? undefined;
}

/** The form value for a stored time: "HH:MM" when `eatenAt` falls on `day` in Warsaw time, otherwise "" (no time). */
export function mealTimeField(eatenAt: string | null | undefined, day: string): string {
  if (!eatenAt || !Number.isFinite(Date.parse(eatenAt))) return "";
  return warsawLocalDate(eatenAt) === day ? warsawLocalTime(eatenAt) : "";
}

/** Default of the field in the add form: the current Warsaw time when logging for today, otherwise "" (unknown). */
export function defaultMealTime(day: string, now: Date = new Date()): string {
  const iso = now.toISOString();
  return warsawLocalDate(iso) === day ? warsawLocalTime(iso) : "";
}

/** Usual time for a meal type (#2206): look-back (days), fewest samples, rounding step (min). */
export const USUAL_MEAL_TIME = { days: 30, minSamples: 3, stepMin: 5 } as const;

/**
 * The user's usual time ("HH:MM", Europe/Warsaw) for `mealType`: the median of their own meals of that type from the
 * `USUAL_MEAL_TIME.days` days up to `day`, rounded to `stepMin` minutes; "" with fewer than `minSamples`. Only real
 * times count: a stored `eaten_at`, or the logging time of a meal logged on its own day (a meal back-filled on a later
 * day was logged long after it was eaten, so its logging time says nothing).
 */
export function usualMealTime<T extends string>(samples: readonly MealTimeSample<T>[], mealType: T, day: string): string {
  if (!isIsoDate(day)) return "";
  const from = addDays(day, -USUAL_MEAL_TIME.days);
  const minutes: number[] = [];
  for (const s of samples) {
    if (s.meal_type !== mealType || !Number.isFinite(Date.parse(s.at))) continue;
    const loggedOn = warsawLocalDate(s.at);
    const mealDay = s.day ?? loggedOn;
    if (mealDay < from || mealDay > day) continue;
    if (s.exact === false && loggedOn !== mealDay) continue;
    const m = parseClockTime(warsawLocalTime(s.at));
    if (m !== null) minutes.push(m);
  }
  if (minutes.length < USUAL_MEAL_TIME.minSamples) return "";
  minutes.sort((a, b) => a - b);
  const mid = Math.floor(minutes.length / 2);
  const median = minutes.length % 2 === 1 ? minutes[mid]! : (minutes[mid - 1]! + minutes[mid]!) / 2;
  return clockAt(Math.round(median / USUAL_MEAL_TIME.stepMin) * USUAL_MEAL_TIME.stepMin).time;
}
