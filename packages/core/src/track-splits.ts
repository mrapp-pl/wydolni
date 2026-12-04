import { lapsForDistance } from "./calculators";
import { formatDuration, formatPace } from "./time";

// Czasy odcinków na bieżni: ile sekund ma trwać 200, 400, 600, 800, 1000, 1200 i 1600 m w danym tempie.
// Czysta arytmetyka (tempo s/km × dystans), do treningu interwałowego na stadionie.

export const TRACK_SPLITS_RANGE = { paceSPerKm: { min: 90, max: 900 } } as const;

export const TRACK_SPLIT_DISTANCES_M = [200, 400, 600, 800, 1000, 1200, 1600] as const;

export interface TrackSplit {
  distanceM: (typeof TRACK_SPLIT_DISTANCES_M)[number];
  seconds: number;
}

/** Czasy odcinków w tempie `paceSPerKm` (1:30–15:00/km); null poza zakresem. */
export function trackSplits(paceSPerKm: number): TrackSplit[] | null {
  const r = TRACK_SPLITS_RANGE.paceSPerKm;
  if (!Number.isFinite(paceSPerKm) || paceSPerKm < r.min || paceSPerKm > r.max) return null;
  return TRACK_SPLIT_DISTANCES_M.map((distanceM) => ({ distanceM, seconds: (paceSPerKm * distanceM) / 1000 }));
}

// --- Rep-time table page (/tabela-tempa/czasy-na-400-m): pace 3:00-7:30 min/km -> 200/400/800/1000/1200 m ---

/** Slug of the rep-time table page under `/tabela-tempa/`. */
export const REP_TIME_TABLE_SLUG = "czasy-na-400-m";
export const REP_TIME_DISTANCES_M = [200, 400, 800, 1000, 1200] as const;
export const REP_TIME_PACE_RANGE_SEC = { min: 180, max: 450, step: 15 } as const;

export interface RepTimeRow {
  paceSecPerKm: number;
  /** pace as "m:ss" */
  pace: string;
  /** rep times as "m:ss", same order as REP_TIME_DISTANCES_M (rounded once, by formatDuration) */
  times: string[];
}

/** Rows for the rep-time table; strings come from the shared time formatters so "x:60" cannot appear. */
export function repTimeTable(): RepTimeRow[] {
  const { min, max, step } = REP_TIME_PACE_RANGE_SEC;
  const rows: RepTimeRow[] = [];
  for (let pace = min; pace <= max; pace += step) {
    rows.push({
      paceSecPerKm: pace,
      pace: formatPace(pace),
      times: REP_TIME_DISTANCES_M.map((m) => formatDuration((pace * m) / 1000)),
    });
  }
  return rows;
}

/** Tab-separated copy of the table (header + rows), `\n` line ends, no trailing newline. */
export function repTimeTsv(headers: readonly string[]): string {
  return [headers, ...repTimeTable().map((r) => [r.pace, ...r.times])].map((r) => r.join("\t")).join("\n");
}

// --- Single-distance track pages (/tabela-tempa/czasy-na-<m>-m for 200, 800, 1000, 1500, 1600, 3000, 5000 m) ---

/** Distances that get their own page besides the 400 m multi-column table (REP_TIME_TABLE_SLUG). */
export const TRACK_TIME_PAGE_DISTANCES_M = [200, 600, 800, 1000, 1500, 1600, 2000, 3000, 3200, 5000, 10000] as const;
export type TrackTimePageDistanceM = (typeof TRACK_TIME_PAGE_DISTANCES_M)[number];

export const trackTimeSlug = (distanceM: number): string => `czasy-na-${distanceM}-m`;

/** Page distance for a slug, or undefined when it is not on the closed list. */
export function trackTimeDistanceFromSlug(slug: string): TrackTimePageDistanceM | undefined {
  return TRACK_TIME_PAGE_DISTANCES_M.find((m) => trackTimeSlug(m) === slug);
}

export interface TrackTimeRow {
  paceSecPerKm: number;
  /** pace as "m:ss" */
  pace: string;
  /** time on the distance, "m:ss" (rounded once, by formatDuration) */
  time: string;
}

/** Time over `distanceM` at a pace given in seconds per km, "m:ss"; "1:00", never "0:60". */
export const trackTimeLabel = (paceSecPerKm: number, distanceM: number): string => formatDuration((paceSecPerKm * distanceM) / 1000);

/** Rows pace -> time for one distance; default paces are those of the 400 m table (3:00-7:30, step 15 s). */
export function trackTimeTable(distanceM: number, paces?: readonly number[]): TrackTimeRow[] {
  const { min, max, step } = REP_TIME_PACE_RANGE_SEC;
  const list = paces ?? Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, i) => min + i * step);
  return list.map((paceSecPerKm) => ({ paceSecPerKm, pace: formatPace(paceSecPerKm), time: trackTimeLabel(paceSecPerKm, distanceM) }));
}

/** Tab-separated copy of a single-distance table (header + rows), `\n` line ends, no trailing newline. */
export function trackTimeTsv(distanceM: number, headers: readonly [string, string]): string {
  return [headers, ...trackTimeTable(distanceM).map((r) => [r.pace, r.time])].map((r) => r.join("\t")).join("\n");
}

/** Length of a standard outdoor athletics track lap, metres. */
export const STANDARD_LAP_M = 400;

/** Laps of a 400 m track in `distanceM` as Polish decimal text ("3,75", "12,5", "4"); never more than two decimals. */
export function trackLapsLabel(distanceM: number, lapM: number = STANDARD_LAP_M): string {
  const laps = lapsForDistance(distanceM / 1000, lapM);
  if (laps === null) return "–";
  return String(Math.round(laps * 100) / 100).replace(".", ",");
}
