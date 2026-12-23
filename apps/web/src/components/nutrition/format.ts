// Formatowanie i odczyt liczb w formularzach żywienia i butów (polski przecinek, zakresy).

import { formatDayLabel, type DayLabelStyle } from "@wydolni/core/calendar";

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

/**
 * Fields show rounded values. A field the user did not touch keeps the exact stored number (0,35 g shown as "0,4"
 * must not become 0,4 because the name was corrected); a changed one takes the typed value.
 */
export const editedValue = (text: string, typed: number | null, stored: number | null | undefined, digits = 1): number | null =>
  text === toField(stored, digits) ? (stored ?? null) : typed;

/** Portions and pieces keep two decimals ("0,25"); one decimal would turn a quarter into 0,3 as soon as the meal is edited. */
export const servingsField = (value: number | null | undefined) => toField(value, 2);

/** Data dnia "YYYY-MM-DD" → „poniedziałek, 2 listopada 2026” (bez przesunięć strefy). */
export function dayLabel(day: string, options: DayLabelStyle | Intl.DateTimeFormatOptions = "full"): string {
  return formatDayLabel(day, options);
}
