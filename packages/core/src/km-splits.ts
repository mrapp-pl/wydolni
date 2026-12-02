// Kilometre splits: a read on a list of per-km paces (e.g. copied from a watch or a results page).
// Paces are seconds per km. Halves are the first and last floor(n / 2) splits; with an odd count the middle one is left out.

import { parseClock } from "./calculators";

export const KM_SPLITS_RANGE = {
  count: { min: 2, max: 100 },
  paceSPerKm: { min: 120, max: 1200 },
} as const;

export interface KmSplitsResult {
  count: number;
  /** mean of the splits [s/km], rounded to 1 s */
  averagePaceSPerKm: number;
  /** fastest split: 1-based kilometre and its pace [s/km] */
  fastest: { km: number; paceSPerKm: number };
  /** slowest split: 1-based kilometre and its pace [s/km] */
  slowest: { km: number; paceSPerKm: number };
  /** slowest minus fastest [s/km] */
  spreadSPerKm: number;
  /** mean of the first half [s/km], rounded to 1 s */
  firstHalfSPerKm: number;
  /** mean of the second half [s/km], rounded to 1 s */
  secondHalfSPerKm: number;
  /** second half minus first half [s/km]; positive = slower second half */
  halfDiffSPerKm: number;
  /** standard deviation of the splits [s/km], one decimal */
  stdDevSPerKm: number;
}

/**
 * Splits written one per line or separated by spaces or semicolons, each "m:ss" (or minutes, "5,5"),
 * e.g. "5:10 5:08\n5:12". null when there are too few or too many, or any value is unreadable or implausible.
 */
export function parseKmSplits(text: string): number[] | null {
  const tokens = text.split(/[\s;]+/).filter((token) => token !== "");
  const r = KM_SPLITS_RANGE;
  if (tokens.length < r.count.min || tokens.length > r.count.max) return null;
  const paces: number[] = [];
  for (const token of tokens) {
    const seconds = parseClock(token);
    if (seconds === null || seconds < r.paceSPerKm.min || seconds > r.paceSPerKm.max) return null;
    paces.push(seconds);
  }
  return paces;
}

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** null for fewer than 2 or more than 100 splits, or a split outside 2:00-20:00/km. */
export function analyzeKmSplits(paces: readonly number[]): KmSplitsResult | null {
  const r = KM_SPLITS_RANGE;
  if (paces.length < r.count.min || paces.length > r.count.max) return null;
  if (paces.some((p) => !Number.isFinite(p) || p < r.paceSPerKm.min || p > r.paceSPerKm.max)) return null;

  let fastestIdx = 0;
  let slowestIdx = 0;
  paces.forEach((p, i) => {
    if (p < paces[fastestIdx]!) fastestIdx = i;
    if (p > paces[slowestIdx]!) slowestIdx = i;
  });
  const avg = mean([...paces]);
  const half = Math.floor(paces.length / 2);
  const first = mean(paces.slice(0, half));
  const second = mean(paces.slice(paces.length - half));
  const variance = mean(paces.map((p) => (p - avg) ** 2));
  return {
    count: paces.length,
    averagePaceSPerKm: Math.round(avg),
    fastest: { km: fastestIdx + 1, paceSPerKm: Math.round(paces[fastestIdx]!) },
    slowest: { km: slowestIdx + 1, paceSPerKm: Math.round(paces[slowestIdx]!) },
    spreadSPerKm: Math.round(paces[slowestIdx]! - paces[fastestIdx]!),
    firstHalfSPerKm: Math.round(first),
    secondHalfSPerKm: Math.round(second),
    halfDiffSPerKm: Math.round(second) - Math.round(first),
    stdDevSPerKm: Math.round(Math.sqrt(variance) * 10) / 10,
  };
}
