// Loops: how many laps of a loop (park path, stadium, backyard-ultra yard of 6.7064 km) cover a target distance.
// Plain arithmetic: whole laps below and above the target and the distance they cover.

export const LOOP_LAPS_RANGE = {
  loopKm: { min: 0.1, max: 50 },
  targetKm: { min: 1, max: 1000 },
} as const;

/** Backyard-ultra yard length [km] (4.1667 miles). */
export const BACKYARD_LOOP_KM = 6.7064;

export interface LoopLapsResult {
  /** whole laps that do not exceed the target (0 when one lap is longer than the target) */
  lapsBelow: number;
  /** whole laps needed to reach the target */
  lapsToReach: number;
  /** distance of `lapsBelow` laps [km] */
  distanceBelowKm: number;
  /** distance of `lapsToReach` laps [km] */
  distanceToReachKm: number;
  /** how far past the target the last lap goes [km]; 0 when the target is an exact multiple of the loop */
  overshootKm: number;
}

/** null when the loop or target is outside LOOP_LAPS_RANGE or not finite. Exact multiples (within 1e-9) count as whole. */
export function loopLaps(loopKm: number, targetKm: number): LoopLapsResult | null {
  const r = LOOP_LAPS_RANGE;
  if (!Number.isFinite(loopKm) || loopKm < r.loopKm.min || loopKm > r.loopKm.max) return null;
  if (!Number.isFinite(targetKm) || targetKm < r.targetKm.min || targetKm > r.targetKm.max) return null;
  const ratio = targetKm / loopKm;
  const nearest = Math.round(ratio);
  const exact = Math.abs(ratio - nearest) < 1e-9;
  const lapsBelow = exact ? nearest : Math.floor(ratio);
  const lapsToReach = exact ? nearest : Math.ceil(ratio);
  const distanceToReachKm = lapsToReach * loopKm;
  return {
    lapsBelow,
    lapsToReach,
    distanceBelowKm: lapsBelow * loopKm,
    distanceToReachKm,
    overshootKm: exact ? 0 : distanceToReachKm - targetKm,
  };
}
