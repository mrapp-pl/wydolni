// Daty dnia "YYYY-MM-DD" w strefie Europe/Warsaw. Jedno miejsce liczenia „dziś”, tygodni i odstępów;
// nigdy toISOString().slice(0, 10) na lokalnej dacie. Arytmetyka na samych datach (UTC, bez godzin),
// więc zmiana czasu letni/zimowy jej nie dotyczy.

export const APP_TIME_ZONE = "Europe/Warsaw";

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Czy tekst to poprawna data dnia "YYYY-MM-DD". */
export function isIsoDate(value: string): boolean {
  try {
    toUtc(value);
    return true;
  } catch {
    return false;
  }
}

/** Years a day in an address may have; others are typing errors, and the database has no year 0. */
const LINK_YEARS = { min: 2000, max: 2100 } as const;

/** The day from an address (`?dzien=2026-12-01`), or null when it is missing, not a real date or far out of range. */
export function linkedDay(value: string | null | undefined): string | null {
  if (!value || !isIsoDate(value)) return null;
  const year = Number(value.slice(0, 4));
  return year >= LINK_YEARS.min && year <= LINK_YEARS.max ? value : null;
}

// Ścisłe: nieistniejący dzień (np. 2027-02-31) rzuca. setUTCFullYear, bo Date.UTC mapuje lata 0–99 na 19xx.
function toUtc(date: string): Date {
  const m = DATE_RE.exec(date);
  const d = new Date(0);
  if (m) d.setUTCFullYear(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (!m || fromUtc(d) !== date) throw new Error(`Niepoprawna data: ${date}`);
  return d;
}

function fromUtc(d: Date): string {
  if (Number.isNaN(d.getTime())) throw new Error("Niepoprawna data (poza zakresem)");
  const y = String(d.getUTCFullYear()).padStart(4, "0");
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Czy od zapamiętanego dnia minęła północ (dla aplikacji wznawianej po nocy). Brak zapamiętanego dnia = nie. */
export function dayChanged(storedDay: string | null, currentDay: string = todayLocal()): boolean {
  return storedDay !== null && storedDay !== currentDay;
}

/**
 * Który dzień pokazać po wznowieniu aplikacji lub powrocie na ekran: jeśli użytkownik oglądał „dzisiaj” z chwili wczytania
 * i minęła północ, przechodzimy na nowe „dzisiaj”; świadomie wybrany inny dzień zostaje bez zmian.
 */
export function followToday(viewedDay: string, loadedToday: string | null, currentDay: string = todayLocal()): string {
  return loadedToday !== null && loadedToday !== currentDay && viewedDay === loadedToday ? currentDay : viewedDay;
}

/** Dzisiejsza data w strefie aplikacji (domyślnie Europe/Warsaw). */
export function todayLocal(now: Date = new Date(), timeZone: string = APP_TIME_ZONE): string {
  if (Number.isNaN(now.getTime())) throw new Error("Niepoprawna data bieżąca");
  try {
    // en-CA formatuje jako YYYY-MM-DD.
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    // środowisko bez danych stref (stary Hermes) — data lokalna urządzenia
    const pad = (n: number, len = 2) => String(n).padStart(len, "0");
    return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }
}

export function addDays(date: string, days: number): string {
  if (!Number.isFinite(days)) throw new Error(`Niepoprawne przesunięcie dni: ${days}`);
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUtc(d);
}

/** Liczba dni od `from` do `to` (dodatnia, gdy `to` później). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

/** Ostatnie `count` dni kończące się na `end` (włącznie), od najstarszego. */
export function dayRange(end: string, count: number): string[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => addDays(end, i - count + 1));
}

/** Dzień tygodnia ISO: 1 = poniedziałek … 7 = niedziela. */
export function isoWeekday(date: string): number {
  const day = toUtc(date).getUTCDay();
  return day === 0 ? 7 : day;
}

/** Poniedziałek tygodnia, w którym leży data. */
export function startOfWeek(date: string): string {
  return addDays(date, 1 - isoWeekday(date));
}

/** Najbliższy poniedziałek od daty (ta sama data, jeśli to poniedziałek). */
export function nextMonday(date: string): string {
  const wd = isoWeekday(date);
  return wd === 1 ? date : addDays(date, 8 - wd);
}

/** Siedem dat tygodnia od poniedziałku. */
export function weekDates(date: string): string[] {
  const monday = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Pierwszy dzień miesiąca daty. */
export function startOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** Przesunięcie o pełne miesiące (zwraca 1. dzień miesiąca). */
export function addMonths(date: string, months: number): string {
  if (!Number.isFinite(months)) throw new Error(`Niepoprawne przesunięcie miesięcy: ${months}`);
  const d = toUtc(startOfMonth(date));
  d.setUTCMonth(d.getUTCMonth() + months);
  return fromUtc(d);
}

/** Siatka miesiąca: pełne tygodnie od poniedziałku (4–6 wierszy po 7 dat). */
export function monthGrid(date: string): string[][] {
  const first = startOfMonth(date);
  const nextFirst = addMonths(first, 1);
  const weeks: string[][] = [];
  for (let monday = startOfWeek(first); monday < nextFirst; monday = addDays(monday, 7)) {
    weeks.push(weekDates(monday));
  }
  return weeks;
}

// --- Polish labels for day dates (the single place for pl-PL day/month/weekday text) ---

/** Named label shapes; an `Intl.DateTimeFormatOptions` object is also accepted for one-off shapes. */
export type DayLabelStyle =
  | "full" // „poniedziałek, 2 listopada 2026”
  | "weekdayDate" // „poniedziałek, 2 listopada”
  | "weekdayDateShort" // „pon., 2 listopada”
  | "dayMonthShort" // „2 lis”
  | "dateLong"; // „2 listopada 2026”

const DAY_LABEL_OPTIONS: Record<DayLabelStyle, Intl.DateTimeFormatOptions> = {
  full: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
  weekdayDate: { weekday: "long", day: "numeric", month: "long" },
  weekdayDateShort: { weekday: "short", day: "numeric", month: "long" },
  dayMonthShort: { day: "numeric", month: "short" },
  dateLong: { day: "numeric", month: "long", year: "numeric" },
};

/** Day "YYYY-MM-DD" → Polish label, no time-zone shift (the calendar date is formatted in UTC). Bad input is returned as is. */
export function formatDayLabel(day: string, style: DayLabelStyle | Intl.DateTimeFormatOptions = "full"): string {
  const options = typeof style === "string" ? DAY_LABEL_OPTIONS[style] : style;
  try {
    return new Intl.DateTimeFormat("pl-PL", { ...options, timeZone: "UTC" }).format(toUtc(day));
  } catch {
    return day;
  }
}

/** First and last day of a week row as short labels ("2 lis"); null for an empty row. Shared by the web and phone calendars. */
export function weekRangeLabels(week: readonly { date: string }[] | null): { from: string; to: string } | null {
  const first = week?.[0];
  const last = week?.[week.length - 1];
  if (!first || !last) return null;
  return { from: formatDayLabel(first.date, "dayMonthShort"), to: formatDayLabel(last.date, "dayMonthShort") };
}

/** `YYYY-MM` or `YYYY-MM-DD` → „listopad 2026” (nominative). Bad input is returned as is. */
export function formatMonthLabel(month: string): string {
  try {
    return new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric", timeZone: "UTC" }).format(toUtc(startOfMonth(month.length === 7 ? `${month}-01` : month)));
  } catch {
    return month;
  }
}

/** Short Polish weekday of a day: „pon.”, „wt.”, … Bad input is returned as is. */
export function weekdayShort(day: string): string {
  return formatDayLabel(day, { weekday: "short" });
}
