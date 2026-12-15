// Whole-plate weighing: one weighed total is split across the recognised items by proportion.
// Pure arithmetic only — the model proposes proportions, this code computes the grams.

export interface PlateItem {
  foodId: string;
  /** Relative share, any non-negative scale (weights, percent, ratios). */
  proportion: number;
}

export interface PlateSplitOptions {
  /** Weight of the plate / container, subtracted from the total (default 0). */
  tareGrams?: number;
  /** Smallest portion for an item with a positive proportion (default 1 g). */
  minGramsPerItem?: number;
}

export type PlateSplitWarning =
  | "invalid_total"
  | "no_proportions"
  | "total_not_above_tare"
  | "min_not_met";

export interface PlateSplitResult {
  items: { foodId: string; grams: number }[];
  /** Grams to distribute: total minus tare, whole grams (0 when not positive). */
  netGrams: number;
  warning?: PlateSplitWarning;
}

const zeros = (items: readonly PlateItem[]) => items.map((i) => ({ foodId: i.foodId, grams: 0 }));

const usable = (p: number): number => (Number.isFinite(p) && p > 0 ? p : 0);

/**
 * Splits `totalGrams` (minus optional tare) across `items` by proportion. Parts are whole grams
 * (largest-remainder method) and always sum exactly to the net total. Items with a positive
 * proportion get at least `minGramsPerItem`, taken from the largest parts.
 */
export function splitPlate(
  totalGrams: number,
  items: readonly PlateItem[],
  options: PlateSplitOptions = {},
): PlateSplitResult {
  if (!Number.isFinite(totalGrams) || totalGrams < 0) {
    return { items: zeros(items), netGrams: 0, warning: "invalid_total" };
  }
  const tare = Number.isFinite(options.tareGrams) ? Math.max(0, options.tareGrams ?? 0) : 0;
  const net = Math.round(totalGrams - tare);
  if (net <= 0) return { items: zeros(items), netGrams: 0, warning: "total_not_above_tare" };

  const weights = items.map((i) => usable(i.proportion));
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return { items: zeros(items), netGrams: net, warning: "no_proportions" };

  const parts = weights.map((w) => {
    const exact = (w / sum) * net;
    return { weight: w, grams: Math.floor(exact), rest: exact - Math.floor(exact) };
  });
  let left = net - parts.reduce((a, p) => a + p.grams, 0);
  const byRemainder = parts
    .filter((p) => p.weight > 0)
    .sort((a, b) => b.rest - a.rest); // stable sort: ties keep input order
  for (let k = 0; left > 0 && byRemainder.length > 0; k = (k + 1) % byRemainder.length, left--) {
    const part = byRemainder[k];
    if (part) part.grams += 1;
  }

  const min = Math.max(1, Math.floor(options.minGramsPerItem ?? 1));
  const active = parts.filter((p) => p.weight > 0);
  let warning: PlateSplitWarning | undefined;
  if (net < min * active.length) {
    warning = "min_not_met";
  } else {
    for (const part of active) {
      while (part.grams < min) {
        // Take one gram from the largest part.
        const donor = active.reduce((best, p) => (p.grams > best.grams ? p : best), part);
        donor.grams -= 1;
        part.grams += 1;
      }
    }
  }

  return { items: items.map((it, i) => ({ foodId: it.foodId, grams: parts[i]?.grams ?? 0 })), netGrams: net, warning };
}

/** Coarse "how much of the plate" choices for the manual (no-AI) plate mode; weights feed `splitPlate` as proportions. */
export const PLATE_SHARES = ["less", "normal", "more"] as const;
export type PlateShare = (typeof PLATE_SHARES)[number];
export const PLATE_SHARE_WEIGHT: Readonly<Record<PlateShare, number>> = { less: 0.5, normal: 1, more: 2 };
