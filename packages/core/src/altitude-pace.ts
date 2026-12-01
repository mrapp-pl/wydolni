// Altitude pace: an approximate pace that costs the same effort at altitude as the planned sea-level pace.
// Deliberately simple model (an estimate, not a measurement): no change up to 600 m above sea level, then the pace
// gets slower by 0.35% for every 100 m above that (about 5% at 2000 m, 8% at 3000 m) for a runner who has not
// adapted to altitude. Real effect depends on the person, adaptation and the event; the module only does arithmetic
// and says nothing about health or acclimatisation.

export const ALTITUDE_PACE_RANGE = {
  altitudeM: { min: 0, max: 4500 },
  paceSPerKm: { min: 90, max: 1200 },
} as const;

/** Altitude [m] up to which the model assumes no change. */
export const ALTITUDE_THRESHOLD_M = 600;
/** Pace slowdown [%] per 100 m above the threshold. */
export const ALTITUDE_PCT_PER_100M = 0.35;

export interface AltitudePaceResult {
  /** slowdown versus the sea-level plan [%], rounded to 0.1 (0 below the threshold) */
  changePct: number;
  /** adjusted pace [s/km], not rounded (display via formatPace) */
  adjustedPaceSPerKm: number;
  /** how many seconds per km slower than the plan, not rounded */
  extraSecPerKm: number;
}

/** null when the pace or altitude is outside ALTITUDE_PACE_RANGE or not finite. */
export function altitudePace(paceSPerKm: number, altitudeM: number): AltitudePaceResult | null {
  const r = ALTITUDE_PACE_RANGE;
  if (!Number.isFinite(paceSPerKm) || paceSPerKm < r.paceSPerKm.min || paceSPerKm > r.paceSPerKm.max) return null;
  if (!Number.isFinite(altitudeM) || altitudeM < r.altitudeM.min || altitudeM > r.altitudeM.max) return null;
  const pct = (Math.max(0, altitudeM - ALTITUDE_THRESHOLD_M) / 100) * ALTITUDE_PCT_PER_100M;
  const adjusted = paceSPerKm * (1 + pct / 100);
  return { changePct: Math.round(pct * 10) / 10, adjustedPaceSPerKm: adjusted, extraSecPerKm: adjusted - paceSPerKm };
}
