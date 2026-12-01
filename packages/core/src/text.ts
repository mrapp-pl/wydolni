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
