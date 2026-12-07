// Aliasy dla modułu żywienia — jedynym źródłem dat dnia (Europe/Warsaw) jest ./calendar.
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
