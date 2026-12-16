import { afterEach, describe, expect, it, vi } from "vitest";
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
});

describe("loadWeekSummary: today's open day (#2243)", () => {
  afterEach(() => void vi.useRealTimers());
  it("says the summary waits for today when two closed days plus today's log reach the minimum", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-16T12:00:00Z"), toFake: ["Date"] }); // Wednesday in Warsaw
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    for (const day of ["2026-12-14", "2026-12-15", "2026-12-16"]) await repo.addMeal({ day, meal_type: "lunch", name: "Obiad", kcal: 700 });
    const r = await loadWeekSummary(repo, store, input("2026-12-16"), false);
    expect(r).toMatchObject({ value: null, logged: 3, missing: 0, waitsForToday: true });
  });

  it("does not wait for today when more days are still needed", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-16T12:00:00Z"), toFake: ["Date"] });
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    for (const day of ["2026-12-15", "2026-12-16"]) await repo.addMeal({ day, meal_type: "lunch", name: "Obiad", kcal: 700 });
    const r = await loadWeekSummary(repo, store, input("2026-12-16"), false);
    expect(r).toMatchObject({ value: null, logged: 2, missing: 1, waitsForToday: false });
  });
});
