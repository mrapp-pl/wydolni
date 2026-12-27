import { describe, expect, it } from "vitest";
import { mealTimeToIso } from "@wydolni/core/eating-window";
import { createActivitiesRepo } from "./activities";
import { createNutritionRepo } from "./nutrition";
import { loadWeekSummary } from "./nutrition-week-load";
import { resolveNutritionDay } from "./nutrition-day";
import { memoryStore } from "./store";
import { createStrengthRepo } from "./strength";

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

  it("names the meal that is smaller on the days below target over the last finished days", async () => {
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    const settings = { sex: "male" as const, birth_year: 1985, height_cm: 180, weight_kg: 78, deficit_per_day: 0, water_ml_per_kg: 35 };
    await repo.saveSettings(settings);
    const saved = await repo.getSettings();
    const target = resolveNutritionDay({ day: "2026-11-10", settings: saved, profile: null, nutritionDay: null, planDays: null, activities: null, wellness: [], goalKcalChange: null, goalFrom: null, week: null }).target!.kcal;
    // 10 days (Nov 1–10): every other day breakfast is ~600 kcal smaller and the day lands well below target
    for (let i = 0; i < 10; i++) {
      const day = `2026-11-${String(i + 1).padStart(2, "0")}`;
      const short = i % 2 === 0;
      await repo.addMeal({ day, meal_type: "breakfast", name: "Śniadanie", kcal: short ? 100 : 700 });
      await repo.addMeal({ day, meal_type: "lunch", name: "Obiad", kcal: Math.round((target - 700) / 2) });
      await repo.addMeal({ day, meal_type: "dinner", name: "Kolacja", kcal: Math.round((target - 700) / 2) });
    }
    const r = await loadWeekSummary(repo, store, { ...input("2026-11-12"), settings: saved }, false);
    // the 14-day window ends on the last day of the (finished) week shown: Nov 2–15; Nov 1 is outside, Nov 11–15 are empty
    expect({ ...r.mealGap, kcal: undefined }).toEqual({ direction: "under", mealType: "breakfast", days: 9, kcal: undefined });
    expect(r.mealGap?.kcal).toBe(600);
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

describe("meal time field (#2199)", () => {
  it("meals back-filled with a time move the eating window; the same meals without a time do not count", async () => {
    const store = memoryStore();
    const repo = createNutritionRepo(store, { now: () => new Date("2026-11-09T08:00:00Z") }); // everything saved on 9.11
    for (const dd of ["02", "03", "04", "05"]) {
      const day = `2026-11-${dd}`;
      await repo.addMeal({ day, meal_type: "breakfast", name: "Owsianka", kcal: 450, eaten_at: mealTimeToIso(day, "07:30") });
      await repo.addMeal({ day, meal_type: "dinner", name: "Kolacja", kcal: 700, eaten_at: mealTimeToIso(day, "19:00") });
    }
    const timed = await loadWeekSummary(repo, store, input("2026-11-05"), false);
    expect(timed.eatingWindow).toEqual({ firstAvgMin: 7 * 60 + 30, lastAvgMin: 19 * 60, days: 4, fromSaveTime: false });

    const plain = createNutritionRepo(memoryStore(), { now: () => new Date("2026-11-09T08:00:00Z") });
    for (const dd of ["02", "03", "04", "05"]) {
      await plain.addMeal({ day: `2026-11-${dd}`, meal_type: "breakfast", name: "Owsianka", kcal: 450 });
      await plain.addMeal({ day: `2026-11-${dd}`, meal_type: "dinner", name: "Kolacja", kcal: 700 });
    }
    expect((await loadWeekSummary(plain, memoryStore(), input("2026-11-05"), false)).eatingWindow).toBeNull();
  });

  it("an edit without a time keeps the stored one, an edit with a time or null changes it; copies keep the clock time (#2208)", async () => {
    const repo = createNutritionRepo(memoryStore());
    const day = "2026-11-02";
    const eaten = mealTimeToIso(day, "07:30");
    const meal = await repo.addMeal({ day, meal_type: "breakfast", name: "Owsianka", kcal: 450, eaten_at: eaten });
    await repo.updateMeal(meal.id, { day, meal_type: "breakfast", name: "Owsianka", kcal: 500 });
    expect((await repo.mealsForDay(day))[0]!.eaten_at).toBe(eaten);
    await repo.updateMeal(meal.id, { day, meal_type: "breakfast", name: "Owsianka", kcal: 500, eaten_at: mealTimeToIso(day, "08:10") });
    expect((await repo.mealsForDay(day))[0]!.eaten_at).toBe(mealTimeToIso(day, "08:10"));
    await repo.updateMeal(meal.id, { day, meal_type: "breakfast", name: "Owsianka", kcal: 500, eaten_at: null });
    expect((await repo.mealsForDay(day))[0]!.eaten_at).toBeNull();
    await repo.updateMeal(meal.id, { day, meal_type: "breakfast", name: "Owsianka", kcal: 500, eaten_at: eaten });
    await repo.copyMeals(day, "2026-11-03");
    expect((await repo.mealsForDay("2026-11-03"))[0]!.eaten_at).toBe(mealTimeToIso("2026-11-03", "07:30"));
  });
});


describe("protein on strength days (#2104)", () => {
  const settings = { sex: "female" as const, weight_kg: 60, height_cm: 168, birth_year: 1990, deficit_per_day: 0 };

  async function week() {
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    const saved = await repo.saveSettings(settings);
    await repo.addMeal({ day: "2026-11-03", meal_type: "lunch", name: "Obiad", kcal: 1500, protein_g: 40, carbs_g: 200, fat_g: 40 });
    await createActivitiesRepo(store).addManual({ started_at: "2026-11-03T17:00:00Z", local_date: "2026-11-03", sport: "strength", duration_s: 3000 });
    return { store, repo, data: { ...input("2026-11-05"), settings: saved } };
  }

  it("adds a protein-only row for a strength day when the module is on", async () => {
    const { store, repo, data } = await week();
    const r = await loadWeekSummary(repo, store, data, false, { strength: true });
    expect(r.fuel).toEqual([]);
    expect(r.strengthFuel).toMatchObject([{ day: "2026-11-03", status: "low", protein: { loggedG: 40 } }]);
  });

  it("a session only planned for the day is not a strength day", async () => {
    const { store, repo, data } = await week();
    await repo.addMeal({ day: "2026-11-04", meal_type: "lunch", name: "Obiad", kcal: 1500, protein_g: 40, carbs_g: 200, fat_g: 40 });
    const strength = createStrengthRepo(store);
    const program = await strength.createProgram({ title: "Siła", weeks: 1 });
    const session = await strength.addSession(program.id, 1, "A");
    await strength.addPrescription(session.id, { exercise: "hip thrust", reps_text: "8", sets: 2 });
    await strength.updateSession(session.id, { planned_on: "2026-11-04" });
    const r = await loadWeekSummary(repo, store, data, false, { strength: true });
    expect(r.strengthFuel.map((row) => row.day)).toEqual(["2026-11-03"]);
  });

  it("has none by default, so neither the module being off nor the coach hub shows strength days", async () => {
    const { store, repo, data } = await week();
    expect((await loadWeekSummary(repo, store, data, false)).strengthFuel).toEqual([]);
  });
});
