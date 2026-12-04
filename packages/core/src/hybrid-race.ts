// Hybrid race planner: split a target time into 8 x 1 km runs, 8 stations and transitions.
// Weights are ILLUSTRATIVE constants, not official figures of any event series. Whole seconds; the parts sum exactly to the target.

export const HYBRID_SEGMENTS = 8;
export const HYBRID_RUN_KM = 1;
/** Share of the target time spent on transitions between run and station (illustrative). */
export const HYBRID_TRANSITION_SHARE = 0.05;
/** Share of the target time spent on the 8 km of running (illustrative). */
export const HYBRID_RUN_SHARE = 0.55;
/** Relative weight of each of the 8 stations (illustrative; sums to 100). */
export const HYBRID_STATION_WEIGHTS: readonly number[] = [10, 14, 12, 14, 12, 9, 13, 16];
export const HYBRID_TIME_RANGE_S = { min: 30 * 60, max: 6 * 3600 } as const;
export type HybridStrategy = "even" | "positive" | "negative";
/** Maximum slow-down (positive) or speed-up (negative) between the first and the last segment, as a fraction of its share. */
export const HYBRID_STRATEGY_SPREAD: Record<HybridStrategy, number> = { even: 0, positive: 0.08, negative: -0.08 };

export interface HybridSegment {
  /** 1…8 */
  index: number;
  runSeconds: number;
  stationSeconds: number;
  transitionSeconds: number;
  segmentSeconds: number;
  /** time from the start at the end of this segment */
  elapsedSeconds: number;
  /** pace of the 1 km run in s/km */
  runPaceSPerKm: number;
}

/** Largest-remainder rounding: integer parts that sum to exactly `total`. */
function apportion(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => (total * w) / sum);
  const floors = exact.map(Math.floor);
  let left = total - floors.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i] = (floors[i] ?? 0) + 1;
    left -= 1;
  }
  return floors;
}

/**
 * Splits a whole-second target time into 8 segments (1 km run + station + transition).
 * `strategy` shifts time towards the end (negative: the later segments are faster, positive: slower).
 * Returns null when the time is not an integer within `HYBRID_TIME_RANGE_S` or the strategy is unknown.
 */
export function hybridSplits(targetSeconds: number, strategy: HybridStrategy): HybridSegment[] | null {
  if (!Number.isInteger(targetSeconds) || targetSeconds < HYBRID_TIME_RANGE_S.min || targetSeconds > HYBRID_TIME_RANGE_S.max) return null;
  const spread = HYBRID_STRATEGY_SPREAD[strategy];
  if (spread === undefined) return null;
  const transitionTotal = Math.round(targetSeconds * HYBRID_TRANSITION_SHARE);
  const runTotal = Math.round(targetSeconds * HYBRID_RUN_SHARE);
  const stationTotal = targetSeconds - transitionTotal - runTotal;
  // factor: first segment (1 - spread/2) … last segment (1 + spread/2), mean 1
  const factor = (i: number) => 1 + spread * (i / (HYBRID_SEGMENTS - 1) - 0.5);
  const runs = apportion(runTotal, Array.from({ length: HYBRID_SEGMENTS }, (_, i) => factor(i)));
  const stations = apportion(stationTotal, HYBRID_STATION_WEIGHTS.map((w, i) => w * factor(i)));
  const transitions = apportion(transitionTotal, Array.from({ length: HYBRID_SEGMENTS }, () => 1));
  let elapsed = 0;
  return runs.map((runSeconds, i) => {
    const stationSeconds = stations[i] ?? 0;
    const transitionSeconds = transitions[i] ?? 0;
    const segmentSeconds = runSeconds + stationSeconds + transitionSeconds;
    elapsed += segmentSeconds;
    return { index: i + 1, runSeconds, stationSeconds, transitionSeconds, segmentSeconds, elapsedSeconds: elapsed, runPaceSPerKm: runSeconds / HYBRID_RUN_KM };
  });
}
