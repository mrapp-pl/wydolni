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
