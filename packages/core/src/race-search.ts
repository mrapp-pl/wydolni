// Site-search entries for races. Kept apart from `site-search.ts`, which the client search bundle imports.

import { raceDistanceLabel, upcomingRaces, type CatalogRace } from "./race-catalog";
import type { SearchEntry } from "./site-search";

/** Search entries for upcoming races only (past races are skipped); `today` = `YYYY-MM-DD` computed locally. */
export function raceSearchEntries(races: readonly CatalogRace[], today: string): SearchEntry[] {
  return upcomingRaces(races, today).map((r) => ({
    kind: "race",
    href: `/starty/${r.id}`,
    title: `${r.name} · ${r.city}`,
    description: `${r.date} · ${r.distancesKm.map(raceDistanceLabel).join(", ")}`,
  }));
}
