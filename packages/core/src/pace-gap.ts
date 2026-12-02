// Pace gap: how many metres a time gap is worth at a given pace ("10 s behind" = how far?).
// Plain arithmetic: metres = seconds / pace [s/km] x 1000.

export const PACE_GAP_RANGE = {
  paceSPerKm: { min: 120, max: 1800 },
  gapSeconds: { min: 0, max: 3600 },
} as const;

export interface PaceGapResult {
  /** distance covered during the gap [m], rounded to 1 m */
  gapMeters: number;
  /** time to cover 100 m at this pace [s], rounded to 1 s */
  secondsPer100m: number;
}

/** null for a pace or gap outside the range or non-finite input. */
export function paceGap(paceSPerKm: number, gapSeconds: number): PaceGapResult | null {
  if (!Number.isFinite(paceSPerKm) || paceSPerKm < PACE_GAP_RANGE.paceSPerKm.min || paceSPerKm > PACE_GAP_RANGE.paceSPerKm.max) return null;
  if (!Number.isFinite(gapSeconds) || gapSeconds < PACE_GAP_RANGE.gapSeconds.min || gapSeconds > PACE_GAP_RANGE.gapSeconds.max) return null;
  return {
    gapMeters: Math.round((gapSeconds / paceSPerKm) * 1000),
    secondsPer100m: Math.round(paceSPerKm / 10),
  };
}
