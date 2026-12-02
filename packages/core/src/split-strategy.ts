// Pacing-strategy comparison for the guide /poradniki/jak-rozlozyc-tempo-na-dystansie:
// the same finish time run as even, negative or positive split. Pure arithmetic, no recommendation.

import { formatDuration, formatPace } from "./time";

export type SplitStrategyId = "even" | "negative" | "positive";

export interface SplitStrategyRow {
  id: SplitStrategyId;
  /** "m:ss" per km in the first / second half */
  firstPace: string;
  secondPace: string;
  /** time at half distance and at the finish, via formatDuration */
  halfTime: string;
  finishTime: string;
  halfSeconds: number;
  finishSeconds: number;
}

/** Default difference between the halves' pace and the average pace, in percent. */
export const SPLIT_STRATEGY_PERCENT = 2;

/**
 * Even / negative (second half `percent` % faster than the average, first half `percent` % slower) /
 * positive (the mirror image). All three have the same finish time. Empty list for a bad distance, time or percent (0–10).
 */
export function splitStrategyTable(distanceKm: number, timeSeconds: number, percent: number = SPLIT_STRATEGY_PERCENT): SplitStrategyRow[] {
  if (!(distanceKm > 0) || !(timeSeconds > 0) || !Number.isFinite(distanceKm) || !Number.isFinite(timeSeconds)) return [];
  if (!Number.isFinite(percent) || percent < 0 || percent > 10) return [];
  const avg = timeSeconds / distanceKm;
  const half = distanceKm / 2;
  const make = (id: SplitStrategyId, factor: number): SplitStrategyRow => {
    const first = avg * (1 + factor);
    const second = avg * (1 - factor);
    const halfSeconds = half * first;
    return {
      id,
      firstPace: formatPace(first),
      secondPace: formatPace(second),
      halfTime: formatDuration(halfSeconds),
      finishTime: formatDuration(halfSeconds + half * second),
      halfSeconds,
      finishSeconds: halfSeconds + half * second,
    };
  };
  return [make("even", 0), make("negative", percent / 100), make("positive", -percent / 100)];
}
