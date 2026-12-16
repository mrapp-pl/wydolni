import { describe, expect, it } from "vitest";
import { lastMealBeforeRun } from "./last-meal-before";
import { createNutritionRepo } from "./nutrition";
import { memoryStore } from "./store";

async function seeded() {
  const store = memoryStore();
  const repo = createNutritionRepo(store);
  const timed = async (day: string, meal_type: "dinner" | "lunch" | "snack", kcal: number, eatenAt: string | null) => {
    const row = await repo.addMeal({ day, meal_type, name: meal_type, kcal });
    if (eatenAt !== null) await repo.meals.update(row.id, { eaten_at: eatenAt });
  };
  return { store, timed };
}

describe("lastMealBeforeRun (#2207)", () => {
  it("finds last night's dinner before an early run (previous Warsaw day is read too)", async () => {
    const { store, timed } = await seeded();
    await timed("2026-12-15", "dinner", 700, "2026-12-15T21:15:00Z");
    expect(await lastMealBeforeRun(store, "2026-12-16T05:00:00Z")).toEqual({ minutesBefore: 465, mealType: "dinner", kcal: 700 });
  });

  it("meals without a clock time are not guessed from when they were logged", async () => {
    const { store, timed } = await seeded();
    await timed("2026-12-16", "lunch", 600, null);
    expect(await lastMealBeforeRun(store, "2026-12-16T15:30:00Z")).toBeNull();
  });

  it("bad start time → null", async () => {
    const { store } = await seeded();
    expect(await lastMealBeforeRun(store, "nope")).toBeNull();
  });
});
