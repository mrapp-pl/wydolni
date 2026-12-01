// Formatowanie i odczyt liczb w formularzach żywienia i butów (polski przecinek, zakresy).

const formatters = new Map<number, Intl.NumberFormat>();

/** Liczba po polsku (przecinek dziesiętny), domyślnie do 1 miejsca po przecinku. */
export function fmt(value: number, digits = 1): string {
  let f = formatters.get(digits);
  if (!f) {
    f = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: digits });
    formatters.set(digits, f);
  }
  return f.format(value);
}

/** Liczba ze znakiem (+1,2 / −0,8). */
export function fmtSigned(value: number, digits = 1): string {
  if (value > 0) return `+${fmt(value, digits)}`;
  if (value < 0) return `−${fmt(Math.abs(value), digits)}`;
  return fmt(0, digits);
}

/** Pole formularza: „21,1” albo „21.1” → 21.1 (także ujemne); pusty tekst → null; śmieci → NaN.
 *  Inna semantyka niż `parseDecimal` z @wydolni/core (tam śmieci → null, bez minusa). */
export function parseFieldNumber(text: string): number | null {
  const trimmed = text.trim().replace(/\s/g, "").replace(",", ".");
  if (trimmed === "") return null;
  return /^-?\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

export type NumberCheck = { value: number | null; error: "number" | "range" | "required" | null };

/** Odczyt pola liczbowego z zakresem. `required: false` → pusty = null bez błędu. */
export function checkNumber(text: string, min: number, max: number, required = false): NumberCheck {
  const value = parseFieldNumber(text);
  if (value === null) return { value: null, error: required ? "required" : null };
  if (Number.isNaN(value)) return { value: null, error: "number" };
  if (value < min || value > max) return { value: null, error: "range" };
  return { value, error: null };
}

/** Tekst pola z liczby zapisanej w bazie (null → pusty). */
export const toField = (value: number | null | undefined, digits = 1) =>
  value === null || value === undefined ? "" : fmt(value, digits).replace(/\s/g, "");

/** Data dnia "YYYY-MM-DD" → „poniedziałek, 2 listopada 2026” (bez przesunięć strefy). */
export function dayLabel(day: string, options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", year: "numeric" }): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("pl-PL", { ...options, timeZone: "UTC" }).format(new Date(Date.UTC(y!, m! - 1, d!)));
}
