import { describe, expect, it } from "vitest";
import { addDays } from "./local-day";
import { MEAL_GAP_RULES, type MealGapDay, mealGapObservation } from "./nutrition-week";

const day = (i: number, kcalByType: Record<string, number>, targetKcal: number | null = 2000): MealGapDay => ({
  date: addDays("2026-12-01", i),
  targetKcal,
  mealCount: Object.keys(kcalByType).length,
  kcalByType,
});
const onTarget = { breakfast: 500, lunch: 800, dinner: 700 }; // 2000
const noBreakfast = { breakfast: 150, lunch: 800, dinner: 700 }; // 1650: short by 350, all at breakfast

describe("mealGapObservation", () => {
  it("needs at least 7 complete days with a target", () => {
    const days = [0, 1, 2, 3, 4, 5].map((i) => day(i, i < 3 ? noBreakfast : onTarget));
    expect(mealGapObservation(days)).toBeNull();
  });

  it("names the meal that is smaller on the days below target", () => {
    const days = Array.from({ length: 10 }, (_, i) => day(i, i % 2 === 0 ? noBreakfast : { ...noBreakfast, breakfast: 400 }));
    // average 1775 → gap −225; missed days (<1800) are the 1650 ones, the rest 1900
    expect(mealGapObservation(days)).toEqual({ direction: "under", mealType: "breakfast", kcal: 250, days: 10 });
  });

  it("says nothing when the gap is spread over the meals", () => {
    const spread = { breakfast: 400, lunch: 700, dinner: 600 }; // each meal ~100 lower
    const days = Array.from({ length: 10 }, (_, i) => day(i, i % 2 === 0 ? spread : onTarget));
    // avg gap = −150 → passes the gap threshold, but no meal holds half of the difference
    expect(mealGapObservation(days)).toBeNull();
  });

  it("says nothing when the average gap is small", () => {
    const days = Array.from({ length: 10 }, (_, i) => day(i, i % 2 === 0 ? { ...onTarget, breakfast: 300 } : onTarget));
    expect(mealGapObservation(days)).toBeNull(); // avg gap −100
  });

  it("finds the meal that is bigger on the days above target", () => {
    const bigDinner = { breakfast: 500, lunch: 800, dinner: 1200 }; // 2500
    const days = Array.from({ length: 8 }, (_, i) => day(i, i % 2 === 0 ? bigDinner : { ...onTarget, dinner: 750 }));
    expect(mealGapObservation(days)).toEqual({ direction: "over", mealType: "dinner", kcal: 450, days: 8 });
  });

  it("leaves out partly logged days and days without a target", () => {
    const partial = { lunch: 600 }; // one meal, 30 % of target → partial, not a "small day"
    const days = [
      ...Array.from({ length: 6 }, (_, i) => day(i, i % 2 === 0 ? noBreakfast : onTarget)),
      day(6, partial),
      day(7, partial),
      day(8, noBreakfast, null),
    ];
    expect(mealGapObservation(days)).toBeNull(); // only 6 complete days with a target
  });

  it("needs days on both sides to compare", () => {
    const days = Array.from({ length: 8 }, (_, i) => day(i, noBreakfast)); // every day missed → nothing to compare with
    expect(mealGapObservation(days)).toBeNull();
  });

  it("keeps the thresholds in one rules object", () => {
    expect(MEAL_GAP_RULES.minDays).toBe(7);
    expect(MEAL_GAP_RULES.windowDays).toBe(14);
  });
});
