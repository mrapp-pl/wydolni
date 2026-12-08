import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MEAL_FOCUS_HREF, wantsMealFocus } from "./focus-link";

describe("meal focus link", () => {
  it("accepts only focus=meal", () => {
    expect(wantsMealFocus("meal")).toBe(true);
    for (const v of [null, undefined, "", "water", "MEAL", "meal "]) expect(wantsMealFocus(v)).toBe(false);
  });

  it("builds a link to the nutrition day with the focus parameter", () => {
    expect(MEAL_FOCUS_HREF).toBe("/app/zywienie?focus=meal");
  });

  it("the Today quick action uses it and the nutrition screen reads it", () => {
    const today = readFileSync(new URL("../dashboard/DashboardScreen.tsx", import.meta.url), "utf8");
    const nutrition = readFileSync(new URL("./NutritionScreen.tsx", import.meta.url), "utf8");
    expect(today).toContain("href={MEAL_FOCUS_HREF}");
    expect(nutrition).toContain("wantsMealFocus(params.get(\"focus\"))");
  });
});
