// Meal time ("Godzina") in the meal forms (issue #2199): the form works with "HH:MM" in Europe/Warsaw, the meal stores
// an ISO instant in `eaten_at`. Conversions reuse the shared Warsaw helpers (`warsawDateTimeToIso`, the same one the
// manual journal entry uses; DST-safe); no `toISOString().slice` on local dates. Import: "@wydolni/core/meal-time".
import { warsawDateTimeToIso, warsawLocalDate, warsawLocalTime } from "./activity-model";
import { isIsoDate } from "./calendar";
import { normalizeClockTime } from "./race-day";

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
