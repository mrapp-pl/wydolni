// Shoe cost per kilometre: price and expected lifetime mileage give zł/km, the cost of a 10 km run,
// and (with weekly distance) how many weeks the pair lasts and the yearly cost. Plain arithmetic;
// the lifetime is the user's own assumption, not a medical or manufacturer claim.

export const SHOE_COST_RANGE = {
  priceZl: { min: 20, max: 3000 },
  lifetimeKm: { min: 100, max: 3000 },
  weeklyKm: { min: 1, max: 300 },
} as const;

export const WEEKS_PER_YEAR = 52;

export interface ShoeCostResult {
  zlPerKm: number;
  zlPer10Km: number;
  weeksLasting: number;
  pairsPerYear: number;
  zlPerYear: number;
}

/** null when out of range (price 20–3000 zł, lifetime 100–3000 km, 1–300 km a week) or not finite. */
export function shoeCost(priceZl: number, lifetimeKm: number, weeklyKm: number): ShoeCostResult | null {
  const r = SHOE_COST_RANGE;
  if (!Number.isFinite(priceZl) || priceZl < r.priceZl.min || priceZl > r.priceZl.max) return null;
  if (!Number.isFinite(lifetimeKm) || lifetimeKm < r.lifetimeKm.min || lifetimeKm > r.lifetimeKm.max) return null;
  if (!Number.isFinite(weeklyKm) || weeklyKm < r.weeklyKm.min || weeklyKm > r.weeklyKm.max) return null;
  const zlPerKm = priceZl / lifetimeKm;
  const weeksLasting = lifetimeKm / weeklyKm;
  const pairsPerYear = (weeklyKm * WEEKS_PER_YEAR) / lifetimeKm;
  return { zlPerKm, zlPer10Km: zlPerKm * 10, weeksLasting, pairsPerYear, zlPerYear: pairsPerYear * priceZl };
}

/** Prices (zł) and assumed lifetimes (km) shown in the shoe cost guide table. Assumptions for comparison only. */
export const SHOE_COST_TABLE_PRICES_ZL = [300, 450, 600, 800] as const;
export const SHOE_COST_TABLE_LIFETIMES_KM = [500, 700, 900] as const;

export interface ShoeCostTableRow {
  priceZl: number;
  /** zł per km for each lifetime in `SHOE_COST_TABLE_LIFETIMES_KM`, same order */
  zlPerKm: number[];
}

/** Table price x assumed lifetime -> zł/km, from `shoeCost`; rows whose values are out of range are dropped. */
export function shoeCostTable(
  prices: readonly number[] = SHOE_COST_TABLE_PRICES_ZL,
  lifetimes: readonly number[] = SHOE_COST_TABLE_LIFETIMES_KM,
): ShoeCostTableRow[] {
  const rows: ShoeCostTableRow[] = [];
  for (const priceZl of prices) {
    const cells = lifetimes.map((km) => shoeCost(priceZl, km, SHOE_COST_RANGE.weeklyKm.min)?.zlPerKm);
    if (cells.every((c): c is number => c !== undefined)) rows.push({ priceZl, zlPerKm: cells });
  }
  return rows;
}
