import { describe, expect, it } from "vitest";
import { createNutritionRepo } from "./nutrition";
import { loadWeekSummary } from "./nutrition-week-load";
import { memoryStore } from "./store";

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

  it("adds a water summary only from 4 logged water days (no target without a weight)", async () => {
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    await repo.addWater("2026-11-02", 2000);
    await repo.addWater("2026-11-03", 1500);
    await repo.addWater("2026-11-04", 1800);
    expect((await loadWeekSummary(repo, store, input("2026-11-05"), false)).water).toBeNull();
    await repo.addWater("2026-11-05", 2200);
    await repo.addWater("2026-11-09", 3000);
    const r = await loadWeekSummary(repo, store, input("2026-11-05"), false);
    expect(r.water).toMatchObject({ loggedDays: 4, totalDays: 7, avgMl: 1880, targetMl: 0 });
  });
});
