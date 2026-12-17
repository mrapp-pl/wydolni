// Quick jump (Ctrl/Cmd+K) in the panel: match a typed query to a destination or to a calendar day.
import { addDays } from "./calendar";
import { normalizeSearchText } from "./search-text";

export interface JumpTarget {
  href: string;
  title: string;
  description: string;
}

const RELATIVE_DAYS: Record<string, number> = { przedwczoraj: -2, wczoraj: -1, dzis: 0, dzisiaj: 0, jutro: 1, pojutrze: 2 };

const isRealDate = (y: number, m: number, d: number): boolean => {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

const pad = (n: number, len = 2) => String(n).padStart(len, "0");

/**
 * A typed day as `YYYY-MM-DD`, or null when the query is not a day.
 * Accepts "wczoraj" / "dziś" / "jutro" (and the day before/after those), `2026-12-05` and `5.12.2026` / `05-12-2026`.
 */
export function parseJumpDate(query: string, today: string): string | null {
  const q = normalizeSearchText(query);
  if (q === "") return null;
  if (q in RELATIVE_DAYS) return addDays(today, RELATIVE_DAYS[q]!);
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(q);
  if (iso) return isRealDate(+iso[1]!, +iso[2]!, +iso[3]!) ? `${iso[1]}-${pad(+iso[2]!)}-${pad(+iso[3]!)}` : null;
  const pl = /^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/.exec(q);
  if (pl) return isRealDate(+pl[3]!, +pl[2]!, +pl[1]!) ? `${pl[3]}-${pad(+pl[2]!)}-${pad(+pl[1]!)}` : null;
  return null;
}

/**
 * Destinations matching every word of the query (Polish diacritics ignored), title hits first;
 * an empty query lists everything in the given order.
 */
export function matchJumpTargets<T extends JumpTarget>(targets: readonly T[], query: string): T[] {
  const words = normalizeSearchText(query).split(" ").filter(Boolean);
  if (words.length === 0) return [...targets];
  const scored: { target: T; score: number; index: number }[] = [];
  targets.forEach((target, index) => {
    const title = normalizeSearchText(target.title);
    const description = normalizeSearchText(target.description);
    let score = 0;
    for (const w of words) {
      if (title.includes(w)) score += 2;
      else if (description.includes(w)) score += 1;
      else return;
    }
    scored.push({ target, score, index });
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((s) => s.target);
}
