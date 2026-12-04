// Static site search: diacritics-insensitive matching over a prebuilt list of pages.
// Pure; the web app builds the entries from its registries (calculators, tools, guides, glossary terms, plans, city pages).

export type SearchKind = "calculator" | "tool" | "guide" | "term" | "plan" | "city" | "race" | "unit";

import { raceDistanceLabel, upcomingRaces, type CatalogRace } from "./race-catalog";

export interface SearchEntry {
  title: string;
  description: string;
  /** Internal path starting with `/`. */
  href: string;
  kind: SearchKind;
}

/** Lowercase, strip diacritics (also Polish ł) and collapse whitespace. */
export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const SEARCH_MAX_RESULTS = 30;

/**
 * Entries matching every word of the query (in title or description), best first:
 * title hits (2 points per word) rank above description-only hits (1 point); ties keep list order.
 * Empty or whitespace-only query → no results.
 */
export function searchEntries<T extends SearchEntry>(entries: readonly T[], query: string, limit = SEARCH_MAX_RESULTS): T[] {
  const words = normalizeSearchText(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const scored: { entry: T; score: number; index: number }[] = [];
  entries.forEach((entry, index) => {
    const title = normalizeSearchText(entry.title);
    const description = normalizeSearchText(entry.description);
    let score = 0;
    for (const w of words) {
      if (title.includes(w)) score += 2;
      else if (description.includes(w)) score += 1;
      else return;
    }
    scored.push({ entry, score, index });
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, Math.max(0, limit)).map((s) => s.entry);
}

/** Search entries for upcoming races only (past races are skipped); `today` = `YYYY-MM-DD` computed locally. */
export function raceSearchEntries(races: readonly CatalogRace[], today: string): SearchEntry[] {
  return upcomingRaces(races, today).map((r) => ({
    kind: "race",
    href: `/starty/${r.id}`,
    title: `${r.name} · ${r.city}`,
    description: `${r.date} · ${r.distancesKm.map(raceDistanceLabel).join(", ")}`,
  }));
}
