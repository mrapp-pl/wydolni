import { describe, expect, it } from "vitest";
import { createNutritionRepo } from "./nutrition";
import { loadWeekSummary } from "./nutrition-week-load";
import { createModulesRepo } from "./modules";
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
});
