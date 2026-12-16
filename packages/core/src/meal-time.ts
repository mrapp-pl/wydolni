// Meal time ("Godzina") in the meal forms (issue #2199): the form works with "HH:MM" in Europe/Warsaw, the meal stores
// an ISO instant in `eaten_at`. Conversions go through the shared Warsaw helpers (DST-safe); no `toISOString().slice`
// on local dates. Import: "@wydolni/core/meal-time".
import { warsawLocalDate, warsawLocalTime, warsawOffsetMinutes } from "./activity-model";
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
  const [y, mo, d] = day.split("-").map(Number) as [number, number, number];
  const [h, mi] = hhmm.split(":").map(Number) as [number, number];
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let ms = wall - warsawOffsetMinutes(wall - 60 * 60_000) * 60_000;
  const offset = warsawOffsetMinutes(ms);
  ms = wall - offset * 60_000;
  return new Date(ms).toISOString();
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

/**
 * Row title in the meal list (#2203): "07:30 · Owsianka" when the meal has a time on its own day (Warsaw), otherwise
 * just the name — untimed rows stay as they were.
 */
export function mealRowTitle(name: string, eatenAt: string | null | undefined, day: string): string {
  const time = mealTimeField(eatenAt, day);
  return time ? `${time} · ${name}` : name;
}
