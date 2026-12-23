import { describe, expect, it } from "vitest";
import { mealTimeToIso } from "@wydolni/core/eating-window";
import { createActivitiesRepo } from "./activities";
import { createConsentsRepo } from "./consents";
import { createNutritionRepo } from "./nutrition";
import type { NutritionDayInput } from "./nutrition-day";
import { memoryStore } from "./store";
import { loadLastMealBefore, trainingMealsForDay } from "./training-meals";

const DAY = "2026-12-07"; // winter: Warsaw = UTC+1
const run = (over: Record<string, unknown> = {}) => ({ local_date: DAY, started_at: "2026-12-07T15:30:00Z", duration_s: 3600, distance_m: 12000, rpe: 8, sport: "run", source: "fit", ...over });
const input = (activities: unknown[] | null) => ({ day: DAY, activities }) as unknown as NutritionDayInput;
const meal = (time: string | null, carbs_g: number | null = 60) => ({ eaten_at: time === null ? null : mealTimeToIso(DAY, time), carbs_g });

describe("trainingMealsForDay", () => {
  it("gives the hard session's window and the carbs before it", () => {
    const r = trainingMealsForDay(input([run()]), [meal("13:00", 70), meal("18:00", 90)], DAY);
    expect(r.windows).toMatchObject([{ startMin: 990, sessionEndMin: 1050, shownEndMin: 1290 }]);
    expect(r.preSession).toMatchObject({ status: "logged", carbsG: 70, session: { sport: "run", startMin: 990 } });
  });
  it("uses the latest long or hard session of the day", () => {
    const r = trainingMealsForDay(input([run(), run({ started_at: "2026-12-07T07:00:00Z" })]), [meal("06:30", 30), meal("13:00", 70)], DAY);
    expect(r.windows).toHaveLength(2);
    expect(r.preSession?.carbsG).toBe(70);
  });
  it("treats a manual entry and the watch file of the same run as one session", () => {
    const watch = run({ started_at: "2026-12-07T15:35:00Z", duration_s: 3480 });
    const r = trainingMealsForDay(input([watch, run({ source: "manual", rpe: 8 })]), [meal("12:32", 70), meal("18:00", 90)], DAY);
    expect(r.windows).toMatchObject([{ startMin: 990, sessionEndMin: 1053, shownEndMin: 1293 }]);
    // 12:32 is inside the 4 h before 16:30; the line names the start the timeline shows
    expect(r.preSession).toMatchObject({ status: "logged", carbsG: 70, session: { startMin: 990 } });
  });
  it("says nothing for easy runs, a manual entry without a time, other days, a future day or no journal", () => {
    const nothing = { windows: [], preSession: null };
    const meals = [meal("10:00")];
    expect(trainingMealsForDay(input([run({ rpe: 3 })]), meals, DAY)).toEqual(nothing);
    expect(trainingMealsForDay(input([run({ source: "manual", started_at: "2026-12-07T11:00:00Z" })]), meals, DAY)).toEqual(nothing);
    expect(trainingMealsForDay(input([run({ local_date: "2026-12-06" })]), meals, DAY)).toEqual(nothing);
    expect(trainingMealsForDay(input([run()]), meals, "2026-12-06")).toEqual(nothing);
    expect(trainingMealsForDay(input(null), meals, DAY)).toEqual(nothing);
  });
});

describe("loadLastMealBefore", () => {
  async function seeded(consent = true) {
    const store = memoryStore();
    if (consent) await createConsentsRepo(store).grant("nutrition_data", { text: "sample consent", channel: "web" });
    const nutrition = createNutritionRepo(store);
    await nutrition.addMeal({ day: DAY, meal_type: "lunch", name: "Obiad", kcal: 650, eaten_at: mealTimeToIso(DAY, "14:20") });
    await nutrition.addMeal({ day: "2026-12-06", meal_type: "dinner", name: "Kolacja", kcal: 500, eaten_at: mealTimeToIso("2026-12-06", "21:00") });
    const add = (started_at: string, sport: "run" | "ride" = "run") => createActivitiesRepo(store).addManual({ started_at, local_date: DAY, sport, duration_s: 3000, distance_m: 9000 });
    return { store, add };
  }
  it("finds the last meal of the day, or of the previous day for a run just after midnight", async () => {
    const { store, add } = await seeded();
    expect(await loadLastMealBefore(store, await add("2026-12-07T15:30:00Z"))).toEqual({ minutesBefore: 130, mealType: "lunch", kcal: 650 });
    expect(await loadLastMealBefore(store, await add("2026-12-06T23:30:00Z"))).toEqual({ minutesBefore: 210, mealType: "dinner", kcal: 500 });
  });
  it("is null for another sport, a manual run without a time and a run with no meal in the 8 h before", async () => {
    const { store, add } = await seeded();
    expect(await loadLastMealBefore(store, await add("2026-12-07T15:30:00Z", "ride"))).toBeNull();
    expect(await loadLastMealBefore(store, await add("2026-12-07T11:00:00Z"))).toBeNull();
    expect(await loadLastMealBefore(store, await add("2026-12-07T06:00:00Z"))).toBeNull();
  });
  it("reads nothing without the nutrition consent", async () => {
    const { store, add } = await seeded(false);
    expect(await loadLastMealBefore(store, await add("2026-12-07T15:30:00Z"))).toBeNull();
  });
});
