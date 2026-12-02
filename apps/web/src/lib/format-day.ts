/** `YYYY-MM-DD` → „18 kwietnia 2027”; liczone w UTC, więc bez przesunięcia dnia. */
export function formatDayLong(day: string): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** `YYYY-MM` → „kwiecień 2027” (mianownik, UTC). */
export function formatMonthYear(month: string): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}
