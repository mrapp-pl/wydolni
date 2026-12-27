// Quick jump (Ctrl/Cmd+K) in the panel: match a typed query to a destination or to a calendar day.
import { addDays } from "./calendar";
import { normalizeSearchText } from "./search-text";

export interface JumpTarget {
  href: string;
  title: string;
  description: string;
  /** other words people type for this screen; matched like the description, never shown */
  keywords?: string;
}

const RELATIVE_DAYS: Record<string, number> = { przedwczoraj: -2, wczoraj: -1, dzis: 0, dzisiaj: 0, jutro: 1, pojutrze: 2 };

const MONTHS = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "wrzesnia", "pazdziernika", "listopada", "grudnia"];

const isRealDate = (y: number, m: number, d: number): boolean => {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

const pad = (n: number, len = 2) => String(n).padStart(len, "0");

/** Day and month without a year: the occurrence nearest to `today` ("1.1" typed in December is the coming January). */
function nearestDay(day: number, month: number, today: string): string | null {
  const year = Number(today.slice(0, 4));
  const now = Date.parse(today);
  const days = [year - 1, year, year + 1].filter((y) => isRealDate(y, month, day)).map((y) => `${y}-${pad(month)}-${pad(day)}`);
  return days.sort((a, b) => Math.abs(Date.parse(a) - now) - Math.abs(Date.parse(b) - now))[0] ?? null;
}

/**
 * A typed day as `YYYY-MM-DD`, or null when the query is not a day.
 * Accepts "wczoraj" / "dziś" / "jutro" (and the day before/after those), `2026-12-05`, `5.12.2026` / `05-12-2026`, `5.12`
 * and "5 grudnia" (with or without a year).
 */
export function parseJumpDate(query: string, today: string): string | null {
  const q = normalizeSearchText(query);
  if (q === "") return null;
  if (q in RELATIVE_DAYS) return addDays(today, RELATIVE_DAYS[q]!);
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(q);
  if (iso) return isRealDate(+iso[1]!, +iso[2]!, +iso[3]!) ? `${iso[1]}-${pad(+iso[2]!)}-${pad(+iso[3]!)}` : null;
  const pl = /^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/.exec(q);
  if (pl) return isRealDate(+pl[3]!, +pl[2]!, +pl[1]!) ? `${pl[3]}-${pad(+pl[2]!)}-${pad(+pl[1]!)}` : null;
  const short = /^(\d{1,2})[./](\d{1,2})\.?$/.exec(q);
  if (short) return nearestDay(+short[1]!, +short[2]!, today);
  const named = /^(\d{1,2}) ([a-z]+)(?: (\d{4}))?$/.exec(q);
  const month = named ? MONTHS.indexOf(named[2]!) + 1 : 0;
  if (!named || month === 0) return null;
  if (named[3] === undefined) return nearestDay(+named[1]!, month, today);
  return isRealDate(+named[3], month, +named[1]!) ? `${named[3]}-${pad(month)}-${pad(+named[1]!)}` : null;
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
    const description = normalizeSearchText(`${target.description} ${target.keywords ?? ""}`);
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
