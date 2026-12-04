// Filter logic for the /starty list. Kept apart from `race-catalog.ts`, which small client bundles (embeds) import.

import type { CatalogRace } from "./race-catalog";
import { normalizeSearchText } from "./search-text";

/** Distance chips on /starty: a race matches a chip when any of its distances falls inside `[min, max]` km. */
export const RACE_DISTANCE_FILTERS = [
  { km: 5, min: 4, max: 7 },
  { km: 10, min: 8, max: 15 },
  { km: 21, min: 20, max: 22 },
  { km: 42, min: 42, max: 43 },
] as const;
export type RaceDistanceFilterKm = (typeof RACE_DISTANCE_FILTERS)[number]["km"];

/** Text matched by the /starty filter: name and city, normalised (lowercase, no diacritics). */
export function raceFilterHaystack(race: Pick<CatalogRace, "name" | "city">): string {
  return normalizeSearchText(`${race.name} ${race.city}`);
}

/** Ids of the races that match every word of `query` (diacritic-insensitive) and the chosen distance chip (null = any). */
export function filterRaceIds(
  races: readonly Pick<CatalogRace, "id" | "name" | "city" | "distancesKm">[],
  query: string,
  distanceKm: RaceDistanceFilterKm | null,
): string[] {
  const words = normalizeSearchText(query).split(" ").filter(Boolean);
  const range = distanceKm === null ? null : RACE_DISTANCE_FILTERS.find((f) => f.km === distanceKm);
  return races
    .filter((r) => {
      const hay = raceFilterHaystack(r);
      if (!words.every((w) => hay.includes(w))) return false;
      return !range || r.distancesKm.some((d) => d >= range.min && d <= range.max);
    })
    .map((r) => r.id);
}
