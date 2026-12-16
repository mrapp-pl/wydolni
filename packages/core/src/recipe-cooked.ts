// Own food from a recipe (#2144): ingredients with grams + the weight of the cooked dish → values per 100 g of the
// dish, saved as an ordinary own food and later logged by grams. Pure; the ingredient list itself is not stored.
// Cooking changes the weight (water lost from soup or meat, water gained by rice or pasta), not the energy, so the
// totals of the raw ingredients are spread over the cooked weight.

import type { Per100g } from "./meals";

/** A cooked weight outside this share of the raw sum is most likely a typo (e.g. 240 instead of 2400 g). */
export const COOKED_WEIGHT_RULES = { minFraction: 0.1, maxFraction: 3 } as const;

export interface CookedIngredient {
  grams: number;
  food: Per100g & { fiberG?: number | null; sugarG?: number | null; saltG?: number | null };
}

export interface CookedDishPer100 {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** null unless every ingredient knows the value (a missing value is not zero) */
  fiberG: number | null;
  sugarG: number | null;
  saltG: number | null;
  /** sum of the ingredients' grams */
  rawWeightG: number;
  /** the weight the values are spread over: the cooked weight, or the raw sum when none was given */
  weightG: number;
}

export type CookedDishError = "empty" | "tooLight" | "tooHeavy";
export type CookedDishResult = { ok: true; per100: CookedDishPer100 } | { ok: false; error: CookedDishError };

const valid = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const round = (n: number, digits: number) => Math.round(n * 10 ** digits) / 10 ** digits;

/**
 * Values per 100 g of the cooked dish. Without a cooked weight the raw total is used (nothing evaporated).
 * Errors: no ingredient with grams → `empty`; cooked weight below 10 % or above 300 % of the raw sum → `tooLight` /
 * `tooHeavy` (likely a typo). kcal rounded to whole numbers, macros and fibre/sugar to 0.1 g, salt to 0.01 g.
 */
export function recipePer100g(ingredients: readonly CookedIngredient[], cookedWeightG: number | null): CookedDishResult {
  const used = ingredients.filter((i) => valid(i.grams) && i.grams > 0 && valid(i.food.kcal));
  const rawWeightG = used.reduce((s, i) => s + i.grams, 0);
  if (used.length === 0 || rawWeightG <= 0) return { ok: false, error: "empty" };
  if (cookedWeightG !== null) {
    if (!valid(cookedWeightG) || cookedWeightG < rawWeightG * COOKED_WEIGHT_RULES.minFraction) return { ok: false, error: "tooLight" };
    if (cookedWeightG > rawWeightG * COOKED_WEIGHT_RULES.maxFraction) return { ok: false, error: "tooHeavy" };
  }
  const weightG = cookedWeightG ?? rawWeightG;
  const total = (pick: (f: CookedIngredient["food"]) => number | null | undefined) =>
    used.reduce((s, i) => s + (valid(pick(i.food)) ? (pick(i.food) as number) : 0) * (i.grams / 100), 0);
  const allKnow = (pick: (f: CookedIngredient["food"]) => number | null | undefined) => used.every((i) => valid(pick(i.food)));
  const per100 = (sum: number) => (sum / weightG) * 100;
  const optional = (pick: (f: CookedIngredient["food"]) => number | null | undefined, digits: number) =>
    allKnow(pick) ? round(per100(total(pick)), digits) : null;
  return {
    ok: true,
    per100: {
      kcal: Math.round(per100(total((f) => f.kcal))),
      proteinG: round(per100(total((f) => f.proteinG)), 1),
      carbsG: round(per100(total((f) => f.carbsG)), 1),
      fatG: round(per100(total((f) => f.fatG)), 1),
      fiberG: optional((f) => f.fiberG, 1),
      sugarG: optional((f) => f.sugarG, 1),
      saltG: optional((f) => f.saltG, 2),
      rawWeightG: round(rawWeightG, 1),
      weightG: round(weightG, 1),
    },
  };
}
