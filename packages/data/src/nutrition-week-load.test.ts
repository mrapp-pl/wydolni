import { describe, expect, it } from "vitest";
import { createNutritionRepo } from "./nutrition";
import { loadWeekSummary } from "./nutrition-week-load";
import { createModulesRepo } from "./modules";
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

  it("checks protein on a day with a completed strength session only while the module is on (#2104)", async () => {
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    await repo.saveSettings({ sex: "female", birth_year: 1990, height_cm: 168, weight_kg: 60, deficit_per_day: 0 });
    const saved = await repo.getSettings();
    // Thu 2026-11-05: an easy day (no plan) with a finished strength session and little protein logged
    await repo.addMeal({ day: "2026-11-05", meal_type: "lunch", name: "Obiad", kcal: 1800, protein_g: 40, carbs_g: 250 });
    const strength = createStrengthRepo(store);
    const program = await strength.createProgram({ title: "Siła", weeks: 1 });
    const session = await strength.addSession(program.id, 1, "A");
    const squat = await strength.addPrescription(session.id, { exercise: "przysiad", reps_text: "5", sets: 1 });
    await strength.updateSession(session.id, { planned_on: "2026-11-05" });
    await strength.logSet(squat.id, { set_no: 1 });
    await strength.setExerciseStatus(squat.id, "done");

    const off = await loadWeekSummary(repo, store, { ...input("2026-11-05"), settings: saved }, false);
    expect(off.fuel).toEqual([]);

    await createModulesRepo(store).save(["running", "nutrition", "strength"]);
    const on = await loadWeekSummary(repo, store, { ...input("2026-11-05"), settings: saved }, false);
    expect(on.fuel).toHaveLength(1);
    expect(on.fuel[0]).toMatchObject({ day: "2026-11-05", focus: "strength", status: "low", hints: ["protein"], carbs: { judged: false } });
  });

  it("a planned strength session that was not completed does not count (#2104 review)", async () => {
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    await repo.saveSettings({ sex: "female", birth_year: 1990, height_cm: 168, weight_kg: 60, deficit_per_day: 0 });
    const saved = await repo.getSettings();
    await repo.addMeal({ day: "2026-11-05", meal_type: "lunch", name: "Obiad", kcal: 1800, protein_g: 40, carbs_g: 250 });
    const strength = createStrengthRepo(store);
    const program = await strength.createProgram({ title: "Siła", weeks: 1 });
    const session = await strength.addSession(program.id, 1, "A");
    const squat = await strength.addPrescription(session.id, { exercise: "przysiad", reps_text: "5", sets: 2 });
    await strength.updateSession(session.id, { planned_on: "2026-11-05" });
    await strength.logSet(squat.id, { set_no: 1 }); // started, not finished
    await createModulesRepo(store).save(["running", "nutrition", "strength"]);
    const r = await loadWeekSummary(repo, store, { ...input("2026-11-05"), settings: saved }, false);
    expect(r.fuel).toEqual([]);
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
