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
