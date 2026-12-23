import { describe, expect, it } from "vitest";
import { firstRunChoices, firstSteps, isFirstRun } from "./first-run";

const empty = { hasUpcomingPlan: false, activeDates: [], executed: [] };

describe("isFirstRun", () => {
  it("is on for an account with no plan, activity or meal", () => {
    expect(isFirstRun(empty, 0)).toBe(true);
  });
  it("switches off after the first value", () => {
    expect(isFirstRun({ ...empty, hasUpcomingPlan: true }, 0)).toBe(false);
    expect(isFirstRun({ ...empty, activeDates: ["2026-12-01"] }, 0)).toBe(
      false,
    );
    expect(
      isFirstRun(
        {
          ...empty,
          executed: [{ date: "2026-12-05", distanceKm: 5, durationS: 1800 }],
        },
        0,
      ),
    ).toBe(false);
    expect(isFirstRun(empty, 350)).toBe(false);
  });
  it("is off for a food diary before breakfast and for a strength plan", () => {
    expect(isFirstRun({ ...empty, mealDays: ["2026-12-20"] }, 0)).toBe(false);
    expect(isFirstRun({ ...empty, hasStrengthPlan: true }, 0)).toBe(false);
    expect(isFirstRun({ ...empty, mealDays: [], hasStrengthPlan: false }, 0)).toBe(true);
  });
});

describe("firstRunChoices", () => {
  it("recommends by profile mode and always offers a workout", () => {
    expect(firstRunChoices("runner")).toEqual(["plan", "workout"]);
    expect(firstRunChoices("lifestyle")).toEqual(["meal", "workout"]);
    expect(firstRunChoices("both")).toEqual(["plan", "meal", "workout"]);
  });
});

describe("firstSteps", () => {
  const nothing = {
    running: true, nutrition: true, strength: false, hasActivity: false, hasMeal: false, hasStrengthPlan: false, hasProfile: false, modulesChosen: false, hasGoal: false,
  };
  const keys = (over: Partial<typeof nothing>) => firstSteps({ ...nothing, ...over }).steps.map((s) => s.key);

  it("runner: history, profile, modules, goal", () => {
    expect(keys({})).toEqual(["history", "profile", "modules", "goal"]);
    expect(firstSteps(nothing)).toMatchObject({ done: 0, next: "history" });
  });
  it("food only and strength only get their own first step", () => {
    expect(keys({ running: false })).toEqual(["meal", "profile", "modules", "goal"]);
    expect(keys({ running: false, nutrition: false, strength: true })).toEqual(["strengthPlan", "modules"]);
  });
  it("skips done steps and ends with nothing to do", () => {
    expect(firstSteps({ ...nothing, hasActivity: true, modulesChosen: true })).toMatchObject({ done: 2, next: "profile" });
    expect(firstSteps({ ...nothing, hasActivity: true, modulesChosen: true, hasProfile: true, hasGoal: true })).toMatchObject({ done: 4, next: null });
  });
});
