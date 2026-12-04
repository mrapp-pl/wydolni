// Liczby w polskim zapisie (przecinek dziesiętny) i rozbicie daty dnia — wspólne dla web i mobile.
// Teksty (nazwy dni, miesięcy) są w i18n; tu tylko liczby i części daty.

/** Liczba z przecinkiem dziesiętnym, np. 10.523 → "10,52". Zaokrąglenie połówek w górę. */
export function formatDecimal(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "–";
  const f = 10 ** digits;
  const rounded = Math.round(value * f) / f;
  return rounded.toFixed(digits).replace(".", ",").replace(/^-(0,?0*)$/, "$1");
}

/** Metry → kilometry z przecinkiem, np. 10523 → "10,52". */
export function formatKm(meters: number, digits = 2): string {
  return formatDecimal(meters / 1000, digits);
}

/** Jedna implementacja parsowania liczby z pola: żyje w `calculators.ts`, tu tylko ponowny eksport. */
export { parseDecimal } from "./calculators";
import { parseClock } from "./calculators";

/** Najdłuższy czas ręcznie wpisanego treningu: 48 h. */
export const MAX_MANUAL_DURATION_S = 48 * 3600;

/**
 * Czas treningu z pola formularza: "45" = 45 min, "52:30" = mm:ss, "1:05:00" = gg:mm:ss.
 * Minuty i sekundy ≥ 60 ("4:75") oraz czas powyżej 48 h to błąd.
 */
export function parseManualDuration(input: string): { seconds: number } | { error: "invalid" | "tooLong" } {
  // wider cap than the default 100 h so over-long input reports "tooLong"; non-finite stays "invalid"
  const seconds = parseClock(input, Number.MAX_SAFE_INTEGER);
  if (seconds === null) return { error: "invalid" };
  return seconds > MAX_MANUAL_DURATION_S ? { error: "tooLong" } : { seconds };
}

export interface DateParts {
  year: number;
  /** 1–12 */
  month: number;
  day: number;
  /** 0 = niedziela … 6 = sobota */
  weekday: number;
}

/** Części daty dnia YYYY-MM-DD (bez stref czasowych — to już data lokalna). */
export function dateParts(localDate: string): DateParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return { year, month, day, weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
}

/** `2026-11-02` → „2.11” (dzień bez zera, miesiąc z zerem); niepoprawny zapis zwracamy bez zmian. */
export function dayDotMonth(localDate: string): string {
  const p = dateParts(localDate);
  return p ? `${p.day}.${String(p.month).padStart(2, "0")}` : localDate;
}

/**
 * Liczba całkowita z pola formularza (tętno, RPE): tylko 1–3 cyfry po przycięciu spacji.
 * "1e2", "0x50", "8,5", "-5" → null (a nie po cichu 100, 80, …). Pusty tekst obsługuje wołający.
 */
export function parseWholeNumber(input: string): number | null {
  const s = input.trim();
  return /^\d{1,3}$/.test(s) ? Number(s) : null;
}
