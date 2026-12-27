// Aliasy dla modułu żywienia — jedynym źródłem dat dnia (Europe/Warsaw) jest ./calendar.
import { addDays, isIsoDate } from "./calendar";
export {
  APP_TIME_ZONE,
  isIsoDate as isDay,
  todayLocal as localDay,
  addDays,
  daysBetween,
  dayRange,
} from "./calendar";

/**
 * An "open" day is today: it is still being logged, so a partial log must not count as under-eating.
 * `today` null/unknown means no day is open.
 */
export function isOpenDay(date: string, today: string | null | undefined): boolean {
  return typeof today === "string" && date === today;
}

/**
 * Day rows for averages: the open day keeps its weight, sleep and mood but not the counts that still grow
 * (calories, steps). Otherwise a breakfast logged in the morning lowers every average on the screen.
 */
export function withoutOpenDay<T extends { day: string; intakeKcal?: number | null; steps?: number | null }>(
  days: readonly T[],
  today: string | null | undefined,
): T[] {
  return days.map((d) => (isOpenDay(d.day, today) ? { ...d, intakeKcal: null, ...("steps" in d ? { steps: null } : {}) } : d));
}

/** Quick day choices for moving a logged meal: today, yesterday, the day before (all local `YYYY-MM-DD`). */
export const MEAL_DAY_OFFSETS = [0, -1, -2] as const;
export type MealDayOffset = (typeof MEAL_DAY_OFFSETS)[number];

export function mealDayChoices(today: string): { offset: MealDayOffset; day: string }[] {
  return MEAL_DAY_OFFSETS.map((offset) => ({ offset, day: addDays(today, offset) }));
}

/**
 * Reads the day typed for a meal. Returns the trimmed `YYYY-MM-DD` when it is a real calendar date,
 * otherwise `null` (empty, malformed or impossible such as 2026-02-31).
 */
export function parseMealDay(text: string): string | null {
  const day = text.trim();
  return isIsoDate(day) ? day : null;
}
