import { describe, expect, it } from "vitest";
import { createNutritionRepo } from "./nutrition";
import { loadMonth } from "./nutrition-calendar-load";
import { loadWeekSummary } from "./nutrition-week-load";
import { createStrengthRepo } from "./strength";
import { createRacesRepo } from "./races";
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

  it("keeps trainings and races without the nutrition consent and reads no meals", async () => {
    const store = memoryStore();
    const nutrition = createNutritionRepo(store);
    const wellness = createWellnessRepo(store);
    await nutrition.addMeal({ day: "2026-12-02", meal_type: "lunch", name: "Obiad", kcal: 700 });
    await createRacesRepo(store).add({ name: "Bieg Mikołajkowy", raceDate: "2026-12-06", distanceKm: 10, priority: "B" });
    const closed = () => Promise.reject(new Error("read without consent"));
    const guarded = { ...nutrition, mealsBetween: closed, nutritionDaysBetween: closed, getSettings: closed, profileBody: closed };
    const month = await loadMonth({ store, nutrition: guarded, wellness }, "2026-12-07", false, "2026-12-07", false, false);
    const cells = month.weeks.flat();
    expect(cells.every((c) => !c.logged && c.targetKcal === null)).toBe(true);
    expect(cells.find((c) => c.date === "2026-12-06")?.races).toHaveLength(1);
  });

  it("puts saved races on their day (any status) and ignores races outside the grid", async () => {
    const store = memoryStore();
    const nutrition = createNutritionRepo(store);
    const wellness = createWellnessRepo(store);
    const races = createRacesRepo(store);
    await races.add({ name: "Bieg Mikołajkowy", raceDate: "2026-12-06", distanceKm: 10, priority: "B" });
    const done = await races.add({ name: "Parkrun", raceDate: "2026-12-06", distanceKm: 5, priority: "C" });
    await races.update(done.id, { status: "finished" });
    await races.add({ name: "Daleki start", raceDate: "2027-03-01", distanceKm: 42.195, priority: "A" });
    const month = await loadMonth({ store, nutrition, wellness }, "2026-12-07", false, "2026-12-07");
    const cells = month.weeks.flat();
    expect(cells.find((c) => c.date === "2026-12-06")?.races).toEqual([
      { name: "Bieg Mikołajkowy", distanceM: 10000, status: "planned" },
      { name: "Parkrun", distanceM: 5000, status: "finished" },
    ]);
    expect(cells.filter((c) => c.races.length > 0)).toHaveLength(1);
  });

  it("marks closed key days with the carbohydrate check and ignores today and easy days", async () => {
    const store = memoryStore();
    const nutrition = createNutritionRepo(store);
    const wellness = createWellnessRepo(store);
    await nutrition.saveSettings({ sex: "male", birth_year: 1990, height_cm: 180, weight_kg: 70, deficit_per_day: 0 });
    await nutrition.saveDay("2026-12-02", { kind: "long" });
    await nutrition.saveDay("2026-12-03", { kind: "long" });
    await nutrition.saveDay("2026-12-04", { kind: "easy" });
    await nutrition.saveDay("2026-12-07", { kind: "long" });
    await nutrition.addMeal({ day: "2026-12-02", meal_type: "lunch", name: "Makaron", kcal: 2600, carbs_g: 700 });
    await nutrition.addMeal({ day: "2026-12-03", meal_type: "lunch", name: "Jajka", kcal: 600, carbs_g: 10 });
    await nutrition.addMeal({ day: "2026-12-04", meal_type: "lunch", name: "Obiad", kcal: 800, carbs_g: 10 });
    await nutrition.addMeal({ day: "2026-12-07", meal_type: "lunch", name: "Obiad", kcal: 800, carbs_g: 10 });
    const month = await loadMonth({ store, nutrition, wellness }, "2026-12-07", false, "2026-12-07");
    const cell = (d: string) => month.weeks.flat().find((c) => c.date === d)!;
    expect(cell("2026-12-02").keyDayCarbs).toBe("met");
    expect(cell("2026-12-03").keyDayCarbs).toBe("low");
    expect(cell("2026-12-04").keyDayCarbs).toBeNull();
    expect(cell("2026-12-07").keyDayCarbs).toBeNull();
    expect(month.summary.keyDays).toEqual({ met: 1, total: 2 });
  });

  it("adds strength minutes to the day targets with one read of the programs, same target in the week summary (#2103)", async () => {
    const store = memoryStore();
    const nutrition = createNutritionRepo(store);
    const wellness = createWellnessRepo(store);
    const settings = await nutrition.saveSettings({ sex: "male", birth_year: 1990, height_cm: 180, weight_kg: 70, deficit_per_day: 0 });
    const strength = createStrengthRepo(store);
    const program = await strength.createProgram({ title: "Siła", weeks: 1 });
    const session = await strength.addSession(program.id, 1, "A");
    await strength.addPrescription(session.id, { exercise: "hip thrust", reps_text: "10", sets: 4 });
    await strength.updateSession(session.id, { planned_on: "2026-12-02" });
    for (const day of ["2026-12-01", "2026-12-02", "2026-12-03"]) await nutrition.addMeal({ day, meal_type: "lunch", name: "Obiad", kcal: 2000 });

    const load = async (on: boolean) => {
      let reads = 0;
      const counting = { ...store, getItem: (key: string) => (key.includes("strength_programs") && reads++, store.getItem(key)) };
      const month = await loadMonth({ store: counting, nutrition, wellness }, "2026-12-07", false, "2026-12-07", on);
      return { reads, target: (d: string) => month.weeks.flat().find((c) => c.date === d)!.targetKcal! };
    };
    const [off, on] = [await load(false), await load(true)];
    expect(on.target("2026-12-02")).toBeGreaterThan(off.target("2026-12-02"));
    expect(on.target("2026-12-03")).toBe(off.target("2026-12-03"));
    expect(on.reads).toBeGreaterThan(0);
    expect(on.reads).toBeLessThanOrEqual(off.reads * 2); // markers + minutes, not one read per day

    const input = { day: "2026-12-02", settings, profile: null, planDays: null, wellness: [], week: null, goalFrom: null };
    const avg = (o: { strength?: boolean }) => loadWeekSummary(nutrition, store, input, false, o).then((r) => r.value!.avgTargetKcal!);
    expect((await avg({ strength: true })) - (await avg({}))).toBeCloseTo((on.target("2026-12-02") - off.target("2026-12-02")) / 3, 0);
  });
});
