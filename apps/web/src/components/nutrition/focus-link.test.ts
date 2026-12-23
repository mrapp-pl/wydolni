import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MEAL_FOCUS_HREF, mealFocusHref, nutritionDayHref, wantsMealFocus } from "./focus-link";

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

describe("the open day stays in the address", () => {
  it("the meal link keeps ?day= and drops nothing else in", () => {
    expect(mealFocusHref("")).toBe(MEAL_FOCUS_HREF);
    expect(mealFocusHref("?day=2026-12-21")).toBe("/app/zywienie?day=2026-12-21&focus=meal");
    expect(mealFocusHref("day=2026-12-21&focus=meal")).toBe("/app/zywienie?day=2026-12-21&focus=meal");
  });

  it("a picked day goes to the address; today has no parameter, so ?day= never holds the screen on an old day", () => {
    expect(nutritionDayHref("2026-12-21", "2026-12-22")).toBe("/app/zywienie?day=2026-12-21");
    expect(nutritionDayHref("2026-12-22", "2026-12-22")).toBe("/app/zywienie");
  });
});
