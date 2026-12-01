// Daty dnia redakcji: liczenie z @wydolni/core/calendar (Europe/Warsaw), tu tylko polski format.
import { isIsoDate, todayLocal } from "@wydolni/core/calendar";

export { isIsoDate };

/** Data dnia `YYYY-MM-DD` w strefie Europe/Warsaw dla podanej chwili (domyślnie teraz). */
export function warsawDate(at: Date = new Date()): string {
  return todayLocal(at);
}

/** `YYYY-MM-DD` → „2 listopada 2026” (pełna polska data do stopki i listy wpisów). */
export function formatPolishDate(isoDate: string): string {
  if (!isIsoDate(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-").map(Number) as [number, number, number];
  return new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}
