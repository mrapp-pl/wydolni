// Pure text helpers for link-preview images. The built-in next/og font has no Polish glyphs,
// so everything drawn is folded to ASCII and truncated to fit the card.

const LETTER_FIX: Record<string, string> = { "ł": "l", "Ł": "L" };

/** Folds Polish diacritics (and other accents) to ASCII; drops anything still non-ASCII. */
export function asciiFold(text: string): string {
  return text
    .replace(/[łŁ]/g, (c) => LETTER_FIX[c] ?? c)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cuts at a word boundary and appends "..." when longer than `max`. */
export function truncateWords(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, Math.max(0, max - 3));
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[ ,.;:-]+$/, "")}...`;
}

export interface CalcOgLines {
  headline: string;
  sub: string;
}

/** Headline (calculator name) and one-line description for the preview card; ASCII-only, length-capped. */
export function calcOgLines(name: string, description: string): CalcOgLines {
  return { headline: truncateWords(asciiFold(name), 44), sub: truncateWords(asciiFold(description), 110) };
}

/** Headline (city name) and a line with the number of places listed on the page; ASCII-only. */
export function cityOgLines(name: string, placeCount: number): CalcOgLines {
  const n = placeCount;
  const noun = n === 1 ? "miejsce" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "miejsca" : "miejsc";
  return { headline: truncateWords(asciiFold(name), 24), sub: `${n} ${noun} do biegania - trasy, parki, parkrun` };
}
