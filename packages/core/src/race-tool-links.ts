// Onward links from a race page (/starty/<id>) to the free tools for that race's distance.
// Pure data mapping: the routes are existing pages (/tempo/<slug>, /tabela-tempa/<slug>, /kalkulatory/limit-czasowy).

import { PACE_TABLE_DISTANCES } from "./pace-table";
import { RACE_TARGETS } from "./race-targets";

/** Slug of the cut-off calculator under /kalkulatory. */
export const CUTOFF_CALC_SLUG = "limit-czasowy";

/** Max difference (km) between a race distance and a tool distance to treat them as the same (e.g. 21.1 vs 21.0975). */
const DISTANCE_TOLERANCE_KM = 0.05;

export interface RaceToolLinks {
  distanceKm: number;
  /** /tabela-tempa/<slug> for this distance, or null */
  paceTableSlug: string | null;
  /** /tempo/<slug>: the middle goal page of this distance, or null */
  goalSlug: string | null;
  /** always the cut-off calculator; only shown together with one of the above */
  cutoffSlug: string;
}

const sameDistance = (a: number, b: number) => Math.abs(a - b) <= DISTANCE_TOLERANCE_KM;

/**
 * Tool links for one race distance, or `null` when there is neither a pace table nor a goal page for it
 * (so the page shows no thin block). Slugs come from `PACE_TABLE_DISTANCES` and `RACE_TARGETS`, never invented.
 */
export function raceToolLinks(distanceKm: number): RaceToolLinks | null {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return null;
  const table = PACE_TABLE_DISTANCES.find((d) => sameDistance(d.distanceKm, distanceKm));
  const goals = RACE_TARGETS.filter((r) => sameDistance(r.distanceKm, distanceKm)).sort((a, b) => a.targetSeconds - b.targetSeconds);
  const goal = goals[Math.floor((goals.length - 1) / 2)];
  if (!table && !goal) return null;
  return { distanceKm, paceTableSlug: table?.slug ?? null, goalSlug: goal?.slug ?? null, cutoffSlug: CUTOFF_CALC_SLUG };
}

/** Links for every known distance of a race, in the given order, without duplicates; empty when none is known. */
export function raceToolLinksFor(distancesKm: readonly number[]): RaceToolLinks[] {
  const out: RaceToolLinks[] = [];
  for (const km of distancesKm) {
    const links = raceToolLinks(km);
    if (links && !out.some((o) => o.paceTableSlug === links.paceTableSlug && o.goalSlug === links.goalSlug)) out.push(links);
  }
  return out;
}
