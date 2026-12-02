// Pace fade: finish time when the pace slows down steadily during a run.
// Kilometre i (from 0) is run at start pace + fade * i / 5, i.e. the pace slows by `fade` seconds per km
// for every 5 km covered. A last partial kilometre is run at the pace of its own start, scaled by its length.

export const PACE_FADE_RANGE = {
  paceSPerKm: { min: 120, max: 1200 },
  distanceKm: { min: 1, max: 100 },
  fadeSPerKmPer5Km: { min: 0, max: 30 },
} as const;

export interface PaceFadeResult {
  /** finish time [s], rounded to 1 s */
  totalSeconds: number;
  /** average pace [s/km], rounded to 1 s */
  averagePaceSPerKm: number;
  /** pace of the last started kilometre [s/km], rounded to 1 s */
  lastKmPaceSPerKm: number;
  /** time lost against holding the starting pace all the way [s], rounded to 1 s */
  lostSeconds: number;
}

/** null for an input outside the range or non-finite. */
export function paceFade(startPaceSPerKm: number, distanceKm: number, fadeSPerKmPer5Km: number): PaceFadeResult | null {
  const r = PACE_FADE_RANGE;
  const inRange = (v: number, b: { min: number; max: number }) => Number.isFinite(v) && v >= b.min && v <= b.max;
  if (!inRange(startPaceSPerKm, r.paceSPerKm) || !inRange(distanceKm, r.distanceKm) || !inRange(fadeSPerKmPer5Km, r.fadeSPerKmPer5Km)) return null;

  const step = fadeSPerKmPer5Km / 5;
  let total = 0;
  let lastPace = startPaceSPerKm;
  for (let km = 0; km < distanceKm; km++) {
    const length = Math.min(1, distanceKm - km);
    lastPace = startPaceSPerKm + step * km;
    total += lastPace * length;
  }
  return {
    totalSeconds: Math.round(total),
    averagePaceSPerKm: Math.round(total / distanceKm),
    lastKmPaceSPerKm: Math.round(lastPace),
    lostSeconds: Math.round(total - startPaceSPerKm * distanceKm),
  };
}
