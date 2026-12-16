import { describe, expect, it } from "vitest";
import { createNutritionRepo } from "./nutrition";
import { loadWeekSummary } from "./nutrition-week-load";
import { memoryStore } from "./store";
import { mealTimeToIso } from "@wydolni/core/meal-time";

const input = (day: string) => ({ day, settings: null, profile: null, planDays: null, wellness: [], week: null, goalFrom: null });

describe("loadWeekSummary", () => {
  it("returns no summary and counts logged days when fewer than the minimum are logged", async () => {
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    await repo.addMeal({ day: "2026-11-03", meal_type: "lunch", name: "Obiad", kcal: 700 });
    const r = await loadWeekSummary(repo, store, input("2026-11-05"), false);
    expect(r).toMatchObject({ week: "2026-11-02", value: null, logged: 1, total: 7 });
  });

  it("averages only logged days of the Monday–Sunday week of the given day", async () => {
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    for (const [day, kcal] of [["2026-11-02", 2000], ["2026-11-04", 2200], ["2026-11-06", 1800], ["2026-11-09", 5000]] as const) {
      await repo.addMeal({ day, meal_type: "lunch", name: "Obiad", kcal });
    }
    const r = await loadWeekSummary(repo, store, input("2026-11-08"), false);
    expect(r.week).toBe("2026-11-02");
    expect(r.logged).toBe(3);
    expect(r.value?.loggedDays).toBe(3);
    expect(r.value?.avgKcal).toBeCloseTo(2000, 5);
    expect(r.value?.avgTargetKcal).toBeNull();
  });

  it("returns no fuel rows when no hard day is known", async () => {
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    await repo.addMeal({ day: "2026-11-03", meal_type: "lunch", name: "Obiad", kcal: 700 });
    const r = await loadWeekSummary(repo, store, input("2026-11-05"), false);
    expect(r.fuel).toEqual([]);
  });
});

describe("eating window from real logging (review on #2162)", () => {
  it("meals added on their own day get the line from their save time; back-filled ones do not", async () => {
    const store = memoryStore();
    let clock = new Date("2026-11-02T06:40:00Z");
    const repo = createNutritionRepo(store, { now: () => clock });
    for (const dd of ["02", "03", "04", "05"]) {
      clock = new Date(`2026-11-${dd}T06:40:00Z`); // 7:40 in Warsaw
      await repo.addMeal({ day: `2026-11-${dd}`, meal_type: "breakfast", name: "Owsianka", kcal: 450 });
      clock = new Date(`2026-11-${dd}T19:50:00Z`); // 20:50
      await repo.addMeal({ day: `2026-11-${dd}`, meal_type: "dinner", name: "Kolacja", kcal: 700 });
    }
    // Back-filled on Monday 9.11 for Friday: does not count.
    clock = new Date("2026-11-09T08:00:00Z");
    await repo.addMeal({ day: "2026-11-06", meal_type: "lunch", name: "Obiad", kcal: 700 });
    await repo.addMeal({ day: "2026-11-06", meal_type: "dinner", name: "Kolacja", kcal: 600 });
    const r = await loadWeekSummary(repo, store, input("2026-11-05"), false);
    expect(r.eatingWindow).toEqual({ firstAvgMin: 7 * 60 + 40, lastAvgMin: 20 * 60 + 50, days: 4, fromSaveTime: true });
  });
});

describe("meal time from the form → eating window (#2199)", () => {
  it("back-filled meals with a time typed in the form count; without one they still do not", async () => {
    const store = memoryStore();
    // Everything logged later, on Monday 9.11 — the save time says nothing about when the meals were eaten.
    const repo = createNutritionRepo(store, { now: () => new Date("2026-11-09T08:00:00Z") });
    for (const dd of ["02", "03", "04", "05"]) {
      const day = `2026-11-${dd}`;
      await repo.addMeal({ day, meal_type: "breakfast", name: "Owsianka", kcal: 450, eaten_at: mealTimeToIso(day, "7:30") ?? null });
      await repo.addMeal({ day, meal_type: "dinner", name: "Kolacja", kcal: 700, eaten_at: mealTimeToIso(day, "19:45") ?? null });
    }
    await repo.addMeal({ day: "2026-11-06", meal_type: "lunch", name: "Obiad", kcal: 700 });
    const r = await loadWeekSummary(repo, store, input("2026-11-05"), false);
    expect(r.eatingWindow).toMatchObject({ firstAvgMin: 7 * 60 + 30, lastAvgMin: 19 * 60 + 45, days: 4 });
  });

  it("a time that is not on the meal's day is not stored, and an edit without a time keeps the stored one", async () => {
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    const copied = await repo.addMeal({ day: "2026-11-03", meal_type: "lunch", name: "Obiad", kcal: 600, eaten_at: "2026-11-02T11:00:00Z" });
    expect(copied.eaten_at).toBeNull();
    const row = await repo.addMeal({ day: "2026-11-03", meal_type: "lunch", name: "Obiad", kcal: 600, eaten_at: "2026-11-03T11:00:00Z" });
    await repo.updateMeal(row.id, { day: "2026-11-03", meal_type: "lunch", name: "Obiad", kcal: 650 });
    expect((await repo.mealsForDay("2026-11-03")).find((m) => m.id === row.id)?.eaten_at).toBe("2026-11-03T11:00:00.000Z");
    await repo.updateMeal(row.id, { day: "2026-11-03", meal_type: "lunch", name: "Obiad", kcal: 650, eaten_at: null });
    expect((await repo.mealsForDay("2026-11-03")).find((m) => m.id === row.id)?.eaten_at).toBeNull();
  });
});
