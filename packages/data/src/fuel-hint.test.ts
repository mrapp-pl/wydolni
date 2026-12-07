import { describe, expect, it } from "vitest";
import type { MealValues } from "@wydolni/core/meals";
import { fuelHintForDay } from "./fuel-hint";
import type { NutritionDayInput, ResolvedNutritionDay } from "./nutrition-day";

const target = { kcal: 3000, macros: { carbsRangeG: { min: 350, max: 450 }, proteinG: 130 } } as unknown as NonNullable<ResolvedNutritionDay["target"]>;
const resolved = (kind: ResolvedNutritionDay["kind"]) => ({ kind, target }) as unknown as ResolvedNutritionDay;
const meal = { kcal: 800, carbs_g: 90, protein_g: 30, fat_g: 20 } as unknown as MealValues;
const input = { day: "2026-12-07", settings: null, profile: null, nutritionDay: null, planDays: null, activities: null, wellness: [] } as NutritionDayInput;

describe("fuelHintForDay", () => {
  it("is hidden for other days than today and without meals", () => {
    expect(fuelHintForDay(input, resolved("long"), [meal], "2026-12-08")).toBeNull();
    expect(fuelHintForDay(input, resolved("long"), [], "2026-12-07")).toBeNull();
  });
  it("is hidden without a target", () => {
    expect(fuelHintForDay(input, { kind: "long", target: null } as unknown as ResolvedNutritionDay, [meal], "2026-12-07")).toBeNull();
  });
  it("shows today's key day with logged carbs", () => {
    const h = fuelHintForDay(input, resolved("quality"), [meal], "2026-12-07");
    expect(h).toMatchObject({ when: "today", kind: "quality", carbsTargetG: 350, status: "low" });
  });
  it("stays hidden on an easy day when tomorrow is unknown", () => {
    expect(fuelHintForDay(input, resolved("easy"), [meal], "2026-12-07")).toBeNull();
  });
});
