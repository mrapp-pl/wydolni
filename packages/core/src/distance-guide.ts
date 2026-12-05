// Table for the guide "running distances in numbers": every row is computed from the shared distance constants.

import { KM_PER_MILE, RACE_DISTANCES, fromKm, type RaceDistanceId } from "./calculators";
import { DISTANCE_KM } from "./paces";

/** Standard lap of an athletics track in metres. */
export const TRACK_LAP_M = 400;

/** Marathon length in metres, rounded to whole metres (42 195 m). */
export const MARATHON_METRES = Math.round(DISTANCE_KM.marathon * 1000);

export type GuideDistanceId = "mile" | "5k" | "10mi" | "10k" | "hm" | "marathon" | "50k" | "100k";

export interface GuideDistanceRow {
  id: GuideDistanceId;
  km: number;
  miles: number;
  /** Laps of a 400 m track (fractional). */
  laps: number;
  /** Slug of the matching page `/tabela-tempa/<slug>`. */
  paceTableSlug: string;
}

const km = (id: RaceDistanceId): number => RACE_DISTANCES.find((d) => d.id === id)!.km;

const DEFS: readonly { id: GuideDistanceId; km: number; paceTableSlug: string }[] = [
  { id: "mile", km: km("mile"), paceTableSlug: "mila" },
  { id: "5k", km: km("5k"), paceTableSlug: "5-km" },
  { id: "10k", km: km("10k"), paceTableSlug: "10-km" },
  { id: "10mi", km: 10 * KM_PER_MILE, paceTableSlug: "10-mil" },
  { id: "hm", km: km("hm"), paceTableSlug: "polmaraton" },
  { id: "marathon", km: km("marathon"), paceTableSlug: "maraton" },
  { id: "50k", km: km("50k"), paceTableSlug: "50-km" },
  { id: "100k", km: km("100k"), paceTableSlug: "100-km" },
];

/** Rows of the distances table, shortest first; miles and laps are computed, not typed. */
export function guideDistanceRows(): GuideDistanceRow[] {
  return DEFS.map((d) => ({
    id: d.id,
    km: d.km,
    miles: fromKm(d.km, "mi"),
    laps: (d.km * 1000) / TRACK_LAP_M,
    paceTableSlug: d.paceTableSlug,
  }));
}
