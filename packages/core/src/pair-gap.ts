// Running together at different paces: how far apart do two runners finish, and what head start evens it out?
// Pure logic, no UI. Display times/paces with formatDuration/formatPace from ./time.
// Import: `@wydolni/core/pair-gap`.

export const PAIR_GAP_RANGE = {
  paceSPerKm: { min: 120, max: 1800 },
  distanceKm: { min: 0.1, max: 1000 },
} as const;

export type PairGap = {
  /** Paces in s/km rounded to whole seconds, `fastPace` <= `slowPace`. */
  readonly fastPace: number;
  readonly slowPace: number;
  /** Finish-time difference over the distance, whole seconds. Also the head start (in time) the slower runner needs. */
  readonly finishGapSeconds: number;
  /** How far the slower runner still is from the finish when the faster one finishes, whole metres. Also the head start (in distance) the slower runner needs. */
  readonly distanceGapMeters: number;
  readonly verdict: "same" | "different";
};

const inRange = (n: number, r: { min: number; max: number }) => Number.isFinite(n) && n >= r.min && n <= r.max;

/** Two paces (s/km, any order) over `distanceKm`. Out-of-range or non-finite input -> null. */
export function pairGap(distanceKm: number, paceA: number, paceB: number): PairGap | null {
  if (!inRange(distanceKm, PAIR_GAP_RANGE.distanceKm)) return null;
  if (!inRange(paceA, PAIR_GAP_RANGE.paceSPerKm) || !inRange(paceB, PAIR_GAP_RANGE.paceSPerKm)) return null;
  const a = Math.round(paceA);
  const b = Math.round(paceB);
  const fastPace = Math.min(a, b);
  const slowPace = Math.max(a, b);
  return {
    fastPace,
    slowPace,
    finishGapSeconds: Math.round(distanceKm * (slowPace - fastPace)),
    distanceGapMeters: Math.round(distanceKm * 1000 * (1 - fastPace / slowPace)),
    verdict: fastPace === slowPace ? "same" : "different",
  };
}
