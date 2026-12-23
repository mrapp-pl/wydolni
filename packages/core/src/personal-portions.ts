// Personal portion sizes learned from the user's own corrections (pure logic, no storage).
// A "correction" is an event where an estimated portion was confirmed with a real weight.

export interface PortionEvent {
  foodId: string;
  /** Portion unit, e.g. "g", "slice", "piece". */
  unit: string;
  estimatedGrams: number;
  confirmedGrams: number;
}

export interface PersonalPortion {
  foodId: string;
  unit: string;
  /** Median of the confirmed grams after outlier trimming, whole grams. */
  grams: number;
  /** Lower and upper quartile of the trimmed confirmed grams, whole grams (for range display). */
  low: number;
  high: number;
  /** Number of valid events used (after trimming). */
  count: number;
  /** Up to `MAX_PORTION_CHIPS` typical amounts for one-tap chips, ascending, whole grams (see `portionChips`). */
  chips: number[];
}

/** Most one-tap portion chips shown for a food. */
export const MAX_PORTION_CHIPS = 3;

/** Chip values are rounded to 5 g (1 g under 20 g) so near-identical amounts collapse into one chip. */
const chipStep = (g: number): number => (g < 20 ? 1 : 5);

/** Minimum number of valid events before a personal value replaces the default. */
export const MIN_PORTION_EVENTS = 3;

const isValid = (e: PortionEvent): boolean =>
  Number.isFinite(e.confirmedGrams) && e.confirmedGrams > 0 && e.foodId !== "" && e.unit !== "";

/** Quantile of an ascending-sorted, non-empty array (linear interpolation). */
function quantile(sorted: readonly number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const a = sorted[lo] ?? 0;
  const b = sorted[hi] ?? a;
  return a + (b - a) * (pos - lo);
}

/** Drops values far from the median: beyond 3 scaled MADs, but never closer than 25 % of the median. */
function trimOutliers(sorted: readonly number[]): number[] {
  const med = quantile(sorted, 0.5);
  const deviations = sorted.map((x) => Math.abs(x - med)).sort((a, b) => a - b);
  const mad = quantile(deviations, 0.5);
  const limit = Math.max(3 * 1.4826 * mad, 0.25 * med);
  return sorted.filter((x) => Math.abs(x - med) <= limit);
}

/**
 * Up to `max` typical amounts from trimmed confirmed grams: most frequent first (ties: closest to the median,
 * then smaller), returned ascending. Pure; the input must be non-empty.
 */
function chipValues(kept: readonly number[], median: number, max: number): number[] {
  const counts = new Map<number, number>();
  for (const x of kept) {
    const step = chipStep(x);
    const v = Math.max(1, Math.round(x / step) * step);
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || Math.abs(a[0] - median) - Math.abs(b[0] - median) || a[0] - b[0])
    .slice(0, max)
    .map(([v]) => v)
    .sort((a, b) => a - b);
}

/**
 * Per food/unit personal portions. Groups with fewer than `minEvents` valid events are left out,
 * so callers fall back to their default. Output order is deterministic (foodId, then unit).
 */
export function personalPortions(
  events: readonly PortionEvent[],
  minEvents: number = MIN_PORTION_EVENTS,
): PersonalPortion[] {
  const groups = new Map<string, { foodId: string; unit: string; values: number[] }>();
  for (const e of events) {
    if (!isValid(e)) continue;
    const key = `${e.foodId}\u0000${e.unit}`;
    const g = groups.get(key) ?? { foodId: e.foodId, unit: e.unit, values: [] };
    g.values.push(e.confirmedGrams);
    groups.set(key, g);
  }
  const out: PersonalPortion[] = [];
  for (const g of groups.values()) {
    if (g.values.length < minEvents) continue;
    const kept = trimOutliers(g.values.sort((a, b) => a - b));
    if (kept.length < minEvents) continue;
    out.push({
      foodId: g.foodId,
      unit: g.unit,
      grams: Math.round(quantile(kept, 0.5)),
      low: Math.round(quantile(kept, 0.25)),
      high: Math.round(quantile(kept, 0.75)),
      count: kept.length,
      chips: chipValues(kept, quantile(kept, 0.5), MAX_PORTION_CHIPS),
    });
  }
  return out.sort((a, b) => (a.foodId < b.foodId ? -1 : a.foodId > b.foodId ? 1 : a.unit < b.unit ? -1 : a.unit > b.unit ? 1 : 0));
}

/** Personal grams for a food/unit, or `defaultGrams` while there is not enough data. */
export function portionGramsFor(
  portions: readonly PersonalPortion[],
  foodId: string,
  unit: string,
  defaultGrams: number,
): { grams: number; personal: boolean } {
  const p = portions.find((x) => x.foodId === foodId && x.unit === unit);
  return p ? { grams: p.grams, personal: true } : { grams: defaultGrams, personal: false };
}

/** Low/high grams for the range display, or undefined while there is not enough data. */
export function rangeFor(
  portions: readonly PersonalPortion[],
  foodId: string,
  unit: string,
): { low: number; high: number } | undefined {
  const p = portions.find((x) => x.foodId === foodId && x.unit === unit);
  return p ? { low: p.low, high: p.high } : undefined;
}

/**
 * One-tap amounts (grams) for a food/unit; empty while there is not enough data or when there is only one typical
 * amount, because the amount field is already filled with it.
 */
export function portionChips(portions: readonly PersonalPortion[], foodId: string, unit: string): number[] {
  const chips = portions.find((x) => x.foodId === foodId && x.unit === unit)?.chips ?? [];
  return chips.length > 1 ? chips : [];
}

/** The meal fields needed to learn portions (a subset of a logged meal row). */
export interface PortionMealRow {
  food_id: string | null;
  grams: number | null;
}

/**
 * Turns already-logged meals into portion events (unit "g": the whole amount eaten, whatever unit it was typed in).
 * Rows without a food or a positive weight are skipped. A logged amount is a confirmed amount, so the estimate is the same value.
 */
export function portionEventsFromMeals(rows: readonly PortionMealRow[]): PortionEvent[] {
  const out: PortionEvent[] = [];
  for (const r of rows) {
    if (!r.food_id || r.grams === null || !Number.isFinite(r.grams) || r.grams <= 0) continue;
    out.push({ foodId: r.food_id, unit: "g", estimatedGrams: r.grams, confirmedGrams: r.grams });
  }
  return out;
}
