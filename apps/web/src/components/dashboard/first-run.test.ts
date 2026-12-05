import { describe, expect, it } from "vitest";
import { firstRunChoices, isFirstRun } from "./first-run";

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
});

describe("firstRunChoices", () => {
  it("recommends by profile mode and always offers a workout", () => {
    expect(firstRunChoices("runner")).toEqual(["plan", "workout"]);
    expect(firstRunChoices("lifestyle")).toEqual(["meal", "workout"]);
    expect(firstRunChoices("both")).toEqual(["plan", "meal", "workout"]);
  });
});
