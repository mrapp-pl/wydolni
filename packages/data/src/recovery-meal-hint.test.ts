import { describe, expect, it } from "vitest";
import type { NutritionDayInput, ResolvedNutritionDay } from "./nutrition-day";
import { recoveryMealForDay } from "./recovery-meal-hint";

const DAY = "2026-12-07"; // winter: Warsaw = UTC+1
const resolved = { weightKg: 70 } as ResolvedNutritionDay;
const run = (over: Record<string, unknown> = {}) => ({ local_date: DAY, started_at: "2026-12-07T07:00:00Z", duration_s: 5400, distance_m: 14000, rpe: null, ...over });
const input = (activities: unknown[]) => ({ day: DAY, activities }) as unknown as NutritionDayInput;
// session 08:00–09:30 Warsaw; default meal logged at 10:00 Warsaw
const meal = (carbs: number | null, protein: number | null, at = "2026-12-07T09:00:00Z") => ({ created_at: at, carbs_g: carbs, protein_g: protein });

describe("recoveryMealForDay", () => {
  it("flags low carbs after a long run and hints to add them", () => {
    const note = recoveryMealForDay(input([run()]), resolved, [meal(30, 30)], DAY);
    expect(note?.status).toBe("low");
    expect(note?.hints).toEqual(["carbs"]);
  });
  it("is ok when the meal covers the guideline", () => {
    expect(recoveryMealForDay(input([run()]), resolved, [meal(80, 30)], DAY)?.status).toBe("ok");
  });
  it("shows nothing for other days, without meals, sessions or body weight", () => {
    expect(recoveryMealForDay(input([run()]), resolved, [meal(30, 30)], "2026-12-08")).toBeNull();
    expect(recoveryMealForDay(input([run()]), resolved, [], DAY)).toBeNull();
    expect(recoveryMealForDay(input([]), resolved, [meal(30, 30)], DAY)).toBeNull();
    expect(recoveryMealForDay(input([run()]), { weightKg: null } as ResolvedNutritionDay, [meal(30, 30)], DAY)).toBeNull();
  });
  it("ignores a short easy session and meals logged before the session ended", () => {
    expect(recoveryMealForDay(input([run({ duration_s: 1800, distance_m: 5000 })]), resolved, [meal(30, 30)], DAY)).toBeNull();
    expect(recoveryMealForDay(input([run()]), resolved, [meal(30, 30, "2026-12-07T06:00:00Z")], DAY)).toBeNull();
  });
});
