import { describe, expect, it } from "vitest";
import { recipePer100g, type CookedIngredient } from "./recipe-cooked";

// Per 100 g, raw.
const carrot = { kcal: 41, proteinG: 0.9, carbsG: 9.6, fatG: 0.2, fiberG: 2.8, sugarG: 4.7, saltG: 0.17 };
const chicken = { kcal: 120, proteinG: 22.5, carbsG: 0, fatG: 2.6, fiberG: 0, sugarG: 0, saltG: 0.15 };
const water = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, sugarG: 0, saltG: 0 };
const rice = { kcal: 350, proteinG: 7, carbsG: 78, fatG: 0.6, fiberG: 1.3, sugarG: 0.1, saltG: 0.01 };

describe("recipePer100g (#2144)", () => {
  const soup: CookedIngredient[] = [
    { grams: 400, food: carrot },
    { grams: 600, food: chicken },
    { grams: 2000, food: water },
  ];

  it("water loss: the cooked pot is lighter, so 100 g of it holds more", () => {
    // totals: kcal 164 + 720 = 884; protein 3.6 + 135 = 138.6; raw 3000 g, cooked 2400 g
    const r = recipePer100g(soup, 2400);
    expect(r).toEqual({
      ok: true,
      per100: { kcal: 37, proteinG: 5.8, carbsG: 1.6, fatG: 0.7, fiberG: 0.5, sugarG: 0.8, saltG: 0.07, rawWeightG: 3000, weightG: 2400 },
    });
  });

  it("water gain: rice weighs more cooked, so 100 g of it holds less", () => {
    const r = recipePer100g([{ grams: 200, food: rice }], 560);
    expect(r.ok && r.per100.kcal).toBe(125); // 700 kcal / 560 g
    expect(r.ok && r.per100.carbsG).toBe(27.9);
  });

  it("without a cooked weight the raw total is used", () => {
    const r = recipePer100g(soup, null);
    expect(r.ok && r.per100.weightG).toBe(3000);
    expect(r.ok && r.per100.kcal).toBe(29);
  });

  it("a missing micronutrient on one ingredient → null for that value, macros still counted", () => {
    const r = recipePer100g([{ grams: 400, food: carrot }, { grams: 600, food: { kcal: 120, proteinG: 22.5, carbsG: 0, fatG: 2.6 } }], 900);
    expect(r.ok && r.per100.fiberG).toBeNull();
    expect(r.ok && r.per100.saltG).toBeNull();
    expect(r.ok && r.per100.proteinG).toBe(15.4);
  });

  it("typo guard: cooked weight below 10 % or above 300 % of the raw sum", () => {
    expect(recipePer100g(soup, 240)).toEqual({ ok: false, error: "tooLight" });
    expect(recipePer100g(soup, 9001)).toEqual({ ok: false, error: "tooHeavy" });
    expect(recipePer100g(soup, 300).ok).toBe(true); // exactly 10 %
    expect(recipePer100g(soup, 9000).ok).toBe(true); // exactly 300 %
    expect(recipePer100g(soup, Number.NaN)).toEqual({ ok: false, error: "tooLight" });
  });

  it("no usable ingredient → empty", () => {
    expect(recipePer100g([], 500)).toEqual({ ok: false, error: "empty" });
    expect(recipePer100g([{ grams: 0, food: carrot }], 500)).toEqual({ ok: false, error: "empty" });
  });
});
