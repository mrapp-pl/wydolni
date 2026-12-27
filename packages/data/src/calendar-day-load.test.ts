import { describe, expect, it } from "vitest";
import { createActivitiesRepo } from "./activities";
import { loadCalendarDay } from "./calendar-day-load";
import { createNutritionRepo } from "./nutrition";
import { createPlanRepo } from "./plan";
import { memoryStore } from "./store";
import { createWellnessRepo } from "./wellness";

const DAY = "2026-12-02";

async function seeded() {
  const store = memoryStore();
  const nutrition = createNutritionRepo(store);
  const wellness = createWellnessRepo(store);
  await createPlanRepo(store).add({ day: DAY, title: "Bieg progowy", distanceKm: 10 });
  await createPlanRepo(store).add({ day: "2026-12-03", title: "Inny dzień", distanceKm: 5 });
  await createActivitiesRepo(store).addManual({ started_at: `${DAY}T06:00:00Z`, local_date: DAY, sport: "run", title: "Rano", duration_s: 3000, distance_m: 10000 });
  await nutrition.addMeal({ day: DAY, meal_type: "lunch", name: "Obiad", kcal: 700, protein_g: 40, carbs_g: 80, fat_g: 20 });
  await nutrition.addMeal({ day: DAY, meal_type: "dinner", name: "Kolacja", kcal: 500, protein_g: 20, carbs_g: 60, fat_g: 10 });
  await wellness.saveDay(DAY, { weight_kg: 70.4, sleep_minutes: 431 });
  return { nutrition, wellness };
}

describe("loadCalendarDay", () => {
  it("gathers the plan, the activities, the meal sum and the body values of that day only", async () => {
    const d = await loadCalendarDay(await seeded(), DAY, true);
    expect(d.plan.map((p) => p.title)).toEqual(["Bieg progowy"]);
    expect(d.activities.map((a) => a.title)).toEqual(["Rano"]);
    expect(d.meals).toMatchObject({ kcal: 1200, proteinG: 60, carbsG: 140, fatG: 30 });
    expect(d.body).toEqual({ weightKg: 70.4, sleepMinutes: 431 });
  });

  it("does not read weight and sleep without the consent", async () => {
    const repos = await seeded();
    const range = () => Promise.reject(new Error("must not be read"));
    expect((await loadCalendarDay({ ...repos, wellness: { ...repos.wellness, range } }, DAY, false)).body).toBeNull();
  });

  it("an empty day has no meal sum instead of zeros", async () => {
    expect(await loadCalendarDay(await seeded(), "2026-12-20", true)).toMatchObject({ plan: [], activities: [], meals: null, body: { weightKg: null, sleepMinutes: null } });
  });
});
