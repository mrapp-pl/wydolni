import { describe, expect, it } from "vitest";
import { isStravaRow } from "./assistant-context";
import { createNutritionRepo } from "./nutrition";
import { dayQualityOf, mealGroups, scoreMeals } from "./nutrition-day";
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
