// Race budget: what one start really costs (entry + travel + accommodation + extras), the cost per race
// kilometre and the season total for a number of similar starts. Plain arithmetic, no recommendations.

export const RACE_BUDGET_RANGE = {
  entryZl: { min: 0, max: 3000 },
  travelZl: { min: 0, max: 10000 },
  stayZl: { min: 0, max: 10000 },
  extrasZl: { min: 0, max: 5000 },
  distanceKm: { min: 1, max: 250 },
  starts: { min: 1, max: 50 },
} as const;

export interface RaceBudgetResult {
  /** total cost of one start [zł] */
  totalZl: number;
  /** cost per race kilometre [zł/km] */
  zlPerKm: number;
  /** entry fee as a share of the total [%]; 0 when the whole start is free */
  entryPercent: number;
  /** total cost of `starts` similar starts [zł] */
  seasonZl: number;
}

/** null when any value is outside RACE_BUDGET_RANGE or not finite; `starts` must be a whole number. */
export function raceBudget(
  entryZl: number,
  travelZl: number,
  stayZl: number,
  extrasZl: number,
  distanceKm: number,
  starts: number,
): RaceBudgetResult | null {
  const r = RACE_BUDGET_RANGE;
  const within = (v: number, b: { min: number; max: number }) => Number.isFinite(v) && v >= b.min && v <= b.max;
  if (!within(entryZl, r.entryZl) || !within(travelZl, r.travelZl) || !within(stayZl, r.stayZl)) return null;
  if (!within(extrasZl, r.extrasZl) || !within(distanceKm, r.distanceKm)) return null;
  if (!within(starts, r.starts) || !Number.isInteger(starts)) return null;
  const totalZl = entryZl + travelZl + stayZl + extrasZl;
  return {
    totalZl,
    zlPerKm: totalZl / distanceKm,
    entryPercent: totalZl === 0 ? 0 : (entryZl / totalZl) * 100,
    seasonZl: totalZl * starts,
  };
}
