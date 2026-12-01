// Long run share: what part of the weekly distance one long run makes up.
// Plain arithmetic. The 25–35 % band is a common rule of thumb for orientation, not a rule.

export const LONG_RUN_SHARE_RANGE = {
  weeklyKm: { min: 5, max: 300 },
  longRunKm: { min: 1, max: 100 },
} as const;

/** Rule-of-thumb band of the long run share of weekly distance [%]. */
export const LONG_RUN_SHARE_BAND = { min: 25, max: 35 } as const;

export type LongRunShareKind = "below" | "within" | "above";

export interface LongRunShareResult {
  /** long run as a share of weekly distance [%] */
  sharePercent: number;
  kind: LongRunShareKind;
  /** the rest of the week without the long run [km] */
  otherKm: number;
  /** long run length that would make 25 % and 35 % of the same week [km] */
  bandMinKm: number;
  bandMaxKm: number;
}

/** null when a value is outside LONG_RUN_SHARE_RANGE, not finite, or the long run exceeds the week. */
export function longRunShare(weeklyKm: number, longRunKm: number): LongRunShareResult | null {
  const r = LONG_RUN_SHARE_RANGE;
  if (!Number.isFinite(weeklyKm) || weeklyKm < r.weeklyKm.min || weeklyKm > r.weeklyKm.max) return null;
  if (!Number.isFinite(longRunKm) || longRunKm < r.longRunKm.min || longRunKm > r.longRunKm.max) return null;
  if (longRunKm > weeklyKm) return null;
  const sharePercent = (longRunKm / weeklyKm) * 100;
  const b = LONG_RUN_SHARE_BAND;
  return {
    sharePercent,
    kind: sharePercent < b.min ? "below" : sharePercent > b.max ? "above" : "within",
    otherKm: weeklyKm - longRunKm,
    bandMinKm: (weeklyKm * b.min) / 100,
    bandMaxKm: (weeklyKm * b.max) / 100,
  };
}
