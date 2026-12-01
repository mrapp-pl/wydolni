import { describe, expect, it } from "vitest";
import { createNutritionRepo } from "./nutrition";
import { memoryStore } from "./store";
import { createTrendsReader } from "./trends";
import { createWellnessRepo } from "./wellness";

describe("createTrendsReader", () => {
  it("pusty magazyn: brak dni, brak danych do wzoru, brak dzienników", async () => {
    const data = await createTrendsReader(memoryStore()).load("2026-11-01", "2026-11-30", "2026-11-30");
    expect(data.days).toEqual([]);
    expect(data.body).toBeNull();
    expect(data.has).toEqual({ wellness: false, meals: false });
  });

  it("łączy dobrostan i kcal z posiłków dzień po dniu, od najstarszego, tylko w zakresie", async () => {
    const store = memoryStore();
    const wellness = createWellnessRepo(store);
    const nutrition = createNutritionRepo(store);
    await wellness.saveDay("2026-11-03", { weight_kg: 71, sleep_minutes: 450, steps: 8000 });
    await wellness.saveDay("2026-11-01", { resting_hr: 46 });
    await wellness.saveDay("2026-10-01", { weight_kg: 80 });
    await nutrition.addMeal({ day: "2026-11-03", meal_type: "lunch", name: "Obiad", kcal: 700 });
    await nutrition.addMeal({ day: "2026-11-03", meal_type: "snack", name: "Baton", kcal: 200 });
    await nutrition.addMeal({ day: "2026-11-02", meal_type: "lunch", name: "Zupa", kcal: 300 });

    const data = await createTrendsReader(store).load("2026-11-01", "2026-11-30", "2026-11-30");
    expect(data.days.map((d) => d.day)).toEqual(["2026-11-01", "2026-11-02", "2026-11-03"]);
    expect(data.days[0]).toMatchObject({ rhr: 46, weightKg: null });
    expect(data.days[1]).toMatchObject({ intakeKcal: 300 });
    expect(data.days[2]).toMatchObject({ weightKg: 71, sleepHours: 7.5, steps: 8000, intakeKcal: 900 });
    expect(data.has).toEqual({ wellness: true, meals: true });
  });
});
