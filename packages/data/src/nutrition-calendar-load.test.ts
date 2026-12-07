import { describe, expect, it } from "vitest";
import { createNutritionRepo } from "./nutrition";
import { loadMonth } from "./nutrition-calendar-load";
import { memoryStore } from "./store";
import { createWellnessRepo } from "./wellness";

describe("loadMonth", () => {
  it("sums meals per day, keeps today open and leaves unlogged days empty", async () => {
    const store = memoryStore();
    const nutrition = createNutritionRepo(store);
    const wellness = createWellnessRepo(store);
    await nutrition.addMeal({ day: "2026-12-02", meal_type: "lunch", name: "Obiad", kcal: 700 });
    await nutrition.addMeal({ day: "2026-12-02", meal_type: "dinner", name: "Kolacja", kcal: 500 });
    await nutrition.addMeal({ day: "2026-12-07", meal_type: "lunch", name: "Obiad", kcal: 300 });
    const month = await loadMonth({ store, nutrition, wellness }, "2026-12-07", false, "2026-12-07");
    const cells = month.weeks.flat();
    const second = cells.find((c) => c.date === "2026-12-02");
    expect(second).toMatchObject({ logged: true, eatenKcal: 1200, open: false });
    expect(cells.find((c) => c.date === "2026-12-07")).toMatchObject({ logged: true, open: true, status: null });
    expect(cells.find((c) => c.date === "2026-12-03")).toMatchObject({ logged: false, eatenKcal: 0 });
    expect(month.summary.loggedDays).toBe(2);
    expect(month.summary.averageKcal).toBe(1200);
  });

  it("does not read weight without the health consent", async () => {
    const store = memoryStore();
    const nutrition = createNutritionRepo(store);
    const wellness = createWellnessRepo(store);
    await wellness.saveDay("2026-12-03", { weight_kg: 70 });
    const without = await loadMonth({ store, nutrition, wellness }, "2026-12-03", false, "2026-12-07");
    expect(without.weeks.flat().find((c) => c.date === "2026-12-03")?.weightKg).toBeNull();
    const withConsent = await loadMonth({ store, nutrition, wellness }, "2026-12-03", true, "2026-12-07");
    expect(withConsent.weeks.flat().find((c) => c.date === "2026-12-03")?.weightKg).toBe(70);
  });
});
