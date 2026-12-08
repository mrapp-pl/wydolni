import { describe, expect, it } from "vitest";
import { GENERIC_FOODS, genericFood } from "./generic-foods";
import { DISH_FOODS, POLISH_DISHES, SEARCHABLE_FOODS, dishAsFood, dishDetails, dishServing } from "./polish-dishes";

describe("Polish dishes", () => {
  it("has about 25 dishes with unique prefixed codes that never clash with generic foods", () => {
    expect(POLISH_DISHES.length).toBeGreaterThanOrEqual(25);
    const codes = POLISH_DISHES.map((x) => x.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) {
      expect(code.startsWith("danie-")).toBe(true);
      expect(genericFood(code)).toBeNull();
    }
  });

  it("resolves every ingredient to an existing generic food with positive grams", () => {
    for (const dish of POLISH_DISHES) {
      expect(dish.ingredients.length).toBeGreaterThan(0);
      for (const ing of dish.ingredients) {
        expect(genericFood(ing.food), `${dish.code}: ${ing.food}`).not.toBeNull();
        expect(ing.grams).toBeGreaterThan(0);
      }
    }
  });

  it("keeps per-serving kcal in a plausible band and macros consistent with 4/4/9", () => {
    for (const dish of POLISH_DISHES) {
      const s = dishServing(dish);
      expect(s.kcal, dish.code).toBeGreaterThanOrEqual(80);
      expect(s.kcal, dish.code).toBeLessThanOrEqual(900);
      const fromMacros = 4 * s.proteinG + 4 * s.carbsG + 9 * s.fatG;
      expect(Math.abs(fromMacros - s.kcal) / s.kcal, dish.code).toBeLessThanOrEqual(0.15);
    }
  });

  it("derives per-100 g values from the serving and uses the serving weight as the piece", () => {
    const dish = POLISH_DISHES.find((x) => x.code === "danie-kopytka")!;
    const s = dishServing(dish);
    const food = dishAsFood(dish);
    expect(s.grams).toBe(250);
    expect(food.pieceG).toBe(250);
    expect(food.kcal).toBe(Math.round((s.kcal / s.grams) * 100));
    expect(food.fdcId).toBe(0);
  });

  it("counts cooking water in the weight but not in the nutrients", () => {
    const dish = POLISH_DISHES.find((x) => x.code === "danie-rosol")!;
    const dry = dishServing({ ...dish, waterG: 0 });
    const wet = dishServing(dish);
    expect(wet.kcal).toBe(dry.kcal);
    expect(wet.grams).toBe(dry.grams + 200);
  });

  it("is exposed through the searchable food list next to the generic foods", () => {
    expect(SEARCHABLE_FOODS).toHaveLength(GENERIC_FOODS.length + DISH_FOODS.length);
    expect(SEARCHABLE_FOODS.some((f) => f.name === "Bigos")).toBe(true);
  });

  it("gives serving details and named ingredients for a dish, null otherwise", () => {
    const d = dishDetails("danie-bigos")!;
    expect(d.servingLabel).toContain("talerz");
    expect(d.ingredients.length).toBe(6);
    expect(d.ingredients.every((x) => x.name.length > 0 && x.grams > 0)).toBe(true);
    expect(d.kcal).toBe(Math.round(dishServing(POLISH_DISHES.find((x) => x.code === "danie-bigos")!).kcal));
    expect(dishDetails("jajko")).toBeNull();
  });
});
