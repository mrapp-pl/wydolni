// Review step of a recognised meal (phone and panel): totals with an honest range (the ±10 g step is `stepPortion`).
// The model proposes items and grams; every number shown or saved is computed here ("model picks, code computes").

import { sumNutrients, type Nutrients } from "./meals";
import { estimateRange, type EstimateConfidence } from "./progress";

export interface ReviewRow {
  include: boolean;
  /** Nutrients for the current grams, or null when no product is matched to the row. */
  nutrients: Nutrients | null;
  confidence: EstimateConfidence;
}

export interface ReviewTotals {
  /** Rows that will be saved (included and matched). */
  count: number;
  total: Nutrients;
  /** kcal range for the estimated sum; null with nothing to save. */
  kcal: { low: number; high: number; confidence: EstimateConfidence } | null;
}

/** Totals of the rows that will be saved; rows without a matched product or switched off are left out. */
export function reviewTotals(rows: readonly ReviewRow[]): ReviewTotals {
  const ready = rows.filter((r): r is ReviewRow & { nutrients: Nutrients } => r.include && r.nutrients !== null);
  return {
    count: ready.length,
    total: sumNutrients(ready.map((r) => r.nutrients)),
    kcal: estimateRange(ready.map((r) => ({ value: r.nutrients.kcal, confidence: r.confidence }))),
  };
}

/** Whether Save works without a single change: at least one row ready and nothing in the way. */
export const canSaveWithoutChanges = (totals: ReviewTotals): boolean => totals.count > 0;

/** Most foods offered in the "usual meal" review (recent / eat-again entries). */
export const USUAL_MEAL_MAX_ITEMS = 6;

/**
 * Starting grams for a known food in the review: the user's own usual portion when there is enough data, otherwise one
 * serving, otherwise 100 g. Whole grams, at least 1.
 */
export function usualStartGrams(
  personalGrams: number | null,
  servingG: number | null,
): number {
  const pick = personalGrams ?? servingG ?? 100;
  return Math.max(1, Math.round(pick));
}

/** Unique ids in order of first appearance (eat-again first, then recent), capped for a short review list. */
export function usualMealIds(...lists: ReadonlyArray<readonly string[]>): string[] {
  const seen = new Set<string>();
  for (const list of lists) for (const id of list) if (!seen.has(id) && seen.size < USUAL_MEAL_MAX_ITEMS) seen.add(id);
  return [...seen];
}
