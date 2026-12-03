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

/** Polish plural of "tydzień": 1 tydzień, 2-4 tygodnie, 5+ tygodni. */
function weeksNoun(n: number): string {
  return n === 1 ? "tydzien" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "tygodnie" : "tygodni";
}

/** Headline (plan name) and a line with the goal distance and the plan length; ASCII-only. */
export function planOgLines(name: string, distanceName: string, weeks: number): CalcOgLines {
  return { headline: truncateWords(asciiFold(name), 30), sub: `${truncateWords(asciiFold(distanceName), 24)} - ${weeks} ${weeksNoun(weeks)}` };
}

/** Removes simple markup (links, emphasis, code, tags) so a definition can be drawn as plain text. */
export function stripMarkup(text: string): string {
  return text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Headline (term) and the first sentence of its definition without markup; ASCII-only, length-capped. */
export function glossaryOgLines(term: string, definition: string): CalcOgLines {
  const plain = stripMarkup(definition);
  const firstSentence = plain.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? plain;
  return { headline: truncateWords(asciiFold(term), 28), sub: truncateWords(asciiFold(firstSentence), 110) };
}

/** `YYYY-MM-DD` → "D.MM.YYYY" (plain digits, no time zones). Empty for a malformed day. */
function dayDigits(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  return m ? `${Number(m[3])}.${m[2]}.${m[1]}` : "";
}

/** Headline (race name) and "city - date - distances"; ASCII-only. Distance labels come from the caller (core helper). */
export function raceOgLines(name: string, city: string, day: string, distanceLabels: readonly string[]): CalcOgLines {
  const parts = [asciiFold(city), dayDigits(day), asciiFold(distanceLabels.join(", "))].filter((p) => p.length > 0);
  return { headline: truncateWords(asciiFold(name), 40), sub: truncateWords(parts.join(" - "), 90) };
}
