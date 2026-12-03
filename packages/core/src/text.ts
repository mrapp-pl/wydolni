/**
 * Przycina tekst do `max` znaków na granicy słowa; przy przycięciu dodaje „…” (wynik nadal ≤ `max`).
 * Tekst, który się mieści, wraca bez zmian.
 */
export function clipAtWord(text: string, max: number): string {
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean.length <= max) return clean;
  const room = Math.max(0, max - 1);
  const cut = clean.slice(0, room + 1);
  const lastSpace = cut.lastIndexOf(" ");
  const base = (lastSpace > 0 ? cut.slice(0, lastSpace) : clean.slice(0, room)).replace(/[\s,;:.–—-]+$/u, "");
  return `${base}…`;
}

/**
 * Polish plural form for a whole number: `one` for 1 (1 bieg), `few` for 2–4, 22–24, 32–34… but not 12–14
 * (3 biegi), `many` for everything else, including 0, 5–21, 25–31 and fractions (5 biegów).
 * Negative numbers use their absolute value. Returns only the word, so callers compose "n + form" themselves.
 */
export function pluralPl(n: number, one: string, few: string, many: string): string {
  if (!Number.isInteger(n)) return many;
  const a = Math.abs(n);
  if (a === 1) return one;
  const last = a % 10;
  const lastTwo = a % 100;
  return last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14) ? few : many;
}

const NBSP = " ";
/** A space after a one-letter Polish word (w, z, i, o, u, a) that stands alone. */
const ONE_LETTER_GAP = /(?<=(?:^|[\s(„"])[wziouaWZIOUA]) (?=\S)/gu;
/** A space between a number and a unit (km/h, min/km, km, m, min, s, kg, kcal, %, and the words minuta, sekunda, metr, kilometr in any form). */
const NUMBER_UNIT_GAP = /(?<=\d) (?=(?:km\/h|min\/km|(?:kilometr|minut|sekund|metr)\p{L}*|km|min|kcal|kg|m|s|%)(?![\p{L}\d]))/gu;

/**
 * Display-only: replaces the plain space after one-letter Polish words and between a number and its
 * unit with U+00A0, so a line never ends in "w", "z" or a bare number. Apply at render only — never to
 * metadata, JSON-LD, aria labels or translation lookups. Text without matches is returned unchanged.
 */
export function nbspPl(text: string): string {
  return text.replace(ONE_LETTER_GAP, NBSP).replace(NUMBER_UNIT_GAP, NBSP);
}
