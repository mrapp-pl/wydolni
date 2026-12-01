// Halves of a run: compare the first and the second half by time. Plain arithmetic, no prediction.

export const SPLIT_BALANCE_RANGE = {
  distanceKm: { min: 1, max: 250 },
  halfSeconds: { min: 30, max: 86_400 },
} as const;

/** Difference of at most this share of the first half counts as an even split [%]. */
export const EVEN_SPLIT_PERCENT = 0.5;

export type SplitKind = "negative" | "even" | "positive";

export interface SplitBalanceResult {
  kind: SplitKind;
  totalSeconds: number;
  /** pace of each half [s/km] */
  firstPaceSecPerKm: number;
  secondPaceSecPerKm: number;
  /** second minus first half [s]; negative = second half faster */
  differenceSeconds: number;
  /** the same difference as a share of the first half [%] */
  differencePercent: number;
  /** pace difference per km [s/km] (second minus first) */
  paceDifferenceSecPerKm: number;
}

/** null when a value is outside SPLIT_BALANCE_RANGE or not finite. */
export function splitBalance(distanceKm: number, firstSeconds: number, secondSeconds: number): SplitBalanceResult | null {
  const r = SPLIT_BALANCE_RANGE;
  if (!Number.isFinite(distanceKm) || distanceKm < r.distanceKm.min || distanceKm > r.distanceKm.max) return null;
  for (const s of [firstSeconds, secondSeconds]) {
    if (!Number.isFinite(s) || s < r.halfSeconds.min || s > r.halfSeconds.max) return null;
  }
  const halfKm = distanceKm / 2;
  const differenceSeconds = secondSeconds - firstSeconds;
  const differencePercent = (differenceSeconds / firstSeconds) * 100;
  const kind: SplitKind =
    Math.abs(differencePercent) <= EVEN_SPLIT_PERCENT ? "even" : differenceSeconds < 0 ? "negative" : "positive";
  return {
    kind,
    totalSeconds: firstSeconds + secondSeconds,
    firstPaceSecPerKm: firstSeconds / halfKm,
    secondPaceSecPerKm: secondSeconds / halfKm,
    differenceSeconds,
    differencePercent,
    paceDifferenceSecPerKm: differenceSeconds / halfKm,
  };
}
