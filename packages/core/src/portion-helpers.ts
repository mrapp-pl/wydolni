// Household portion helpers for the phone "how much?" step: one tap puts a rough weight in the amount field.
// Rough by nature (≈ 1 g per ml), so the labels say "about"; the numbers come from `HOUSEHOLD_GRAMS`, never from a model.

import { HOUSEHOLD_GRAMS } from "./meal-line";

export type PortionHelperKind = "teaspoon" | "tablespoon" | "handful" | "glass" | "piece" | "serving";

export interface PortionHelper {
  kind: PortionHelperKind;
  grams: number;
  /** True for fixed household measures, false for the product's own piece or serving weight. */
  approximate: boolean;
}

export interface PortionHelperSizes {
  pieceG?: number | null;
  servingG?: number | null;
}

/** Whether a weight is a plausible, positive number of grams for a portion. */
const usable = (g: number | null | undefined): g is number => typeof g === "number" && Number.isFinite(g) && g > 0 && g <= 5000;

/**
 * Chips for one product: its own piece and serving first (exact weights from the product), then the household
 * measures that make sense for the product's kind. `liquid` adds the glass; a product known by piece weight skips
 * the teaspoon, which is only useful for small amounts (≤ 20 g per 100 g would be nonsense for a whole egg).
 */
export function portionHelpers(sizes: PortionHelperSizes, opts: { liquid?: boolean } = {}): PortionHelper[] {
  const out: PortionHelper[] = [];
  if (usable(sizes.pieceG)) out.push({ kind: "piece", grams: Math.round(sizes.pieceG), approximate: false });
  if (usable(sizes.servingG) && sizes.servingG !== sizes.pieceG) {
    out.push({ kind: "serving", grams: Math.round(sizes.servingG), approximate: false });
  }
  if (!usable(sizes.pieceG)) out.push({ kind: "teaspoon", grams: HOUSEHOLD_GRAMS.teaspoon, approximate: true });
  out.push({ kind: "tablespoon", grams: HOUSEHOLD_GRAMS.tablespoon, approximate: true });
  if (!usable(sizes.pieceG)) out.push({ kind: "handful", grams: HOUSEHOLD_GRAMS.handful, approximate: true });
  if (opts.liquid) out.push({ kind: "glass", grams: HOUSEHOLD_GRAMS.glass, approximate: true });
  return out;
}
