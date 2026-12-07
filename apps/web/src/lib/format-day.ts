import { formatDayLabel, formatMonthLabel } from "@wydolni/core/calendar";

/** `YYYY-MM-DD` → „18 kwietnia 2027”; liczone w UTC, więc bez przesunięcia dnia. */
export function formatDayLong(day: string): string {
  return formatDayLabel(day, "dateLong");
}

/** `YYYY-MM` → „kwiecień 2027” (mianownik, UTC). */
export function formatMonthYear(month: string): string {
  return formatMonthLabel(month);
}
