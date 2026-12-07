import { describe, expect, it } from "vitest";
import { isStravaRow } from "./assistant-context";
import { createNutritionRepo } from "./nutrition";
import { dayQualityOf, genericToFoodInput, isDishFood, mealGroups, proteinSpreadOf, scoreMeals, searchGenericFoods } from "./nutrition-day";
import { memoryStore } from "./store";


function repoFor() {
  let tick = 0;
  let seq = 0;
  return createNutritionRepo(memoryStore(), {
    now: () => new Date(Date.UTC(2026, 10, 2, 12, 0, tick++)),
    newId: () => `id-${String(seq++).padStart(3, "0")}`,
  });
}

describe("scoreMeals", () => {
  it("returns null for an empty meal group", () => {
    expect(scoreMeals([], new Map(), false)).toBeNull();
  });
});

describe("dayQualityOf", () => {
  it("has no score and zero totals when nothing was eaten", () => {
    const result = dayQualityOf([], []);
    expect(result.score).toBeNull();
    expect(result.quality.sodiumMg.value).toBe(0);
    expect(result.quality.fiberG.value).toBe(0);
  });

  it("sums sodium, sugar and fibre from the entries and scores the day from the groups", async () => {
    const repo = repoFor();
    await repo.addMeal({ day: "2026-11-02", meal_type: "breakfast", name: "Owsianka", kcal: 400, protein_g: 15, carbs_g: 60, fat_g: 10, sugar_g: 5, fiber_g: 8, sodium_mg: 100 });
    await repo.addMeal({ day: "2026-11-02", meal_type: "lunch", name: "Ryż z kurczakiem", kcal: 600, protein_g: 40, carbs_g: 70, fat_g: 12, sugar_g: 3, fiber_g: 4, sodium_mg: 500 });
    const meals = await repo.mealsForDay("2026-11-02");
    const groups = mealGroups(meals, [], "easy");
    const { score, quality } = dayQualityOf(meals, groups);
    expect(quality.sodiumMg.value).toBe(600);
    expect(quality.fiberG.value).toBe(12);
    expect(quality.sugarG.value).toBe(8);
    expect(score).not.toBeNull();
    expect(score!).toBeGreaterThanOrEqual(1);
    expect(score!).toBeLessThanOrEqual(10);
  });
});

describe("isStravaRow", () => {
  it("flags only rows whose source is exactly strava (those never reach the AI)", () => {
    expect(isStravaRow({ source: "strava" })).toBe(true);
    expect(isStravaRow({ source: "user" })).toBe(false);
    expect(isStravaRow({ source: "Strava" })).toBe(false);
    expect(isStravaRow({})).toBe(false);
  });
});

describe("searchGenericFoods", () => {
  it("finds Polish dishes with kcal computed from their ingredients", () => {
    const hits = searchGenericFoods("pierogi ruskie", new Set());
    const dish = hits.find((f) => isDishFood(f));
    expect(dish?.name).toBe("Pierogi ruskie");
    expect(dish!.kcal).toBeGreaterThan(100);
    expect(genericToFoodInput(dish!).piece_g).toBe(dish!.pieceG);
  });

  it("still returns generic foods and hides names the user already owns", () => {
    const hits = searchGenericFoods("jajko", new Set());
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((f) => !isDishFood(f))).toBe(true);
    const own = new Set(hits.map((f) => f.name));
    expect(searchGenericFoods("jajko", own)).toEqual([]);
  });

  it("finds dishes by plain name, alias and without Polish diacritics", () => {
    expect(searchGenericFoods("bigos", new Set()).some((f) => f.name === "Bigos")).toBe(true);
    expect(searchGenericFoods("schabowy", new Set()).some((f) => f.name === "Kotlet schabowy")).toBe(true);
    expect(searchGenericFoods("zurek", new Set()).some((f) => f.name.startsWith("Żurek"))).toBe(true);
  });

  it("puts the dish first when typing its name, and finds dishes by alias", () => {
    expect(searchGenericFoods("bigos", new Set())[0]?.name).toBe("Bigos");
    expect(searchGenericFoods("ryba w panierce", new Set()).some((f) => f.name === "Dorsz smażony w panierce")).toBe(true);
  });

  it("returns nothing for an empty query", () => {
    expect(searchGenericFoods("", new Set())).toEqual([]);
  });
});

describe("proteinSpreadOf", () => {
  const lopsided = [
    { meal_type: "breakfast", protein_g: 10 },
    { meal_type: "dinner", protein_g: 70 },
  ];
  it("flags a finished day with most protein in one meal", () => {
    expect(proteinSpreadOf(lopsided, "2026-12-06", "2026-12-07")?.dominant).toEqual({ slot: "dinner", sharePct: 88 });
  });
  it("never judges today, a balanced day or an empty day", () => {
    expect(proteinSpreadOf(lopsided, "2026-12-07", "2026-12-07")?.dominant).toBeNull();
    expect(proteinSpreadOf([{ meal_type: "breakfast", protein_g: 40 }, { meal_type: "dinner", protein_g: 40 }], "2026-12-06", "2026-12-07")?.dominant).toBeNull();
    expect(proteinSpreadOf([{ meal_type: "lunch", protein_g: null }], "2026-12-06", "2026-12-07")).toBeNull();
  });
});
