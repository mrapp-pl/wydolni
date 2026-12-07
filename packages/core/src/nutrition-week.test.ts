import { describe, expect, it } from "vitest";
import { loggingCoverage, loggingCoverageLine, type NutritionWeekDay, type ProteinSpreadMeal, proteinSpreadObservation, weeklyNutritionSummary } from "./nutrition-week";

const day = (n: number, over: Partial<NutritionWeekDay> = {}): NutritionWeekDay => ({
  date: `2026-12-0${n}`,
  logged: true,
  eatenKcal: 2000,
  eatenProteinG: 120,
  eatenCarbsG: 250,
  targetKcal: 2200,
  hard: false,
  carbsMinG: 280,
  ...over,
});

describe("weeklyNutritionSummary", () => {
  it("returns null under 3 logged days", () => {
    expect(weeklyNutritionSummary([day(1), day(2), day(3, { logged: false })], 70)).toBeNull();
    expect(weeklyNutritionSummary([], 70)).toBeNull();
  });

  it("averages only logged days and counts them honestly", () => {
    const days = [day(1), day(2, { eatenKcal: 2400 }), day(3, { eatenKcal: 1600 }), day(4, { logged: false, eatenKcal: 0 }), day(5, { logged: false })];
    const s = weeklyNutritionSummary(days, 70);
    expect(s?.loggedDays).toBe(3);
    expect(s?.totalDays).toBe(5);
    expect(s?.avgKcal).toBeCloseTo(2000);
    expect(s?.avgTargetKcal).toBe(2200);
    expect(s?.avgDiffKcal).toBeCloseTo(-200);
  });

  it("handles a missing target and ignores days without one", () => {
    const none = weeklyNutritionSummary([day(1, { targetKcal: null }), day(2, { targetKcal: null }), day(3, { targetKcal: null })], 70);
    expect(none?.avgTargetKcal).toBeNull();
    expect(none?.avgDiffKcal).toBeNull();
    const some = weeklyNutritionSummary([day(1, { targetKcal: null }), day(2, { eatenKcal: 2300 }), day(3, { eatenKcal: 2100 })], 70);
    expect(some?.avgTargetKcal).toBe(2200);
    expect(some?.avgDiffKcal).toBeCloseTo(0);
  });

  it("computes protein per kg, null without a valid weight", () => {
    const days = [day(1), day(2), day(3), day(4)];
    expect(weeklyNutritionSummary(days, 60)?.avgProteinGPerKg).toBeCloseTo(2);
    expect(weeklyNutritionSummary(days, null)?.avgProteinGPerKg).toBeNull();
    expect(weeklyNutritionSummary(days, 0)?.avgProteinGPerKg).toBeNull();
  });

  it("hides protein per kg under 4 logged days but keeps the rest of the summary", () => {
    const s = weeklyNutritionSummary([day(1), day(2), day(3), day(4, { logged: false })], 60);
    expect(s?.loggedDays).toBe(3);
    expect(s?.avgProteinGPerKg).toBeNull();
    expect(s?.avgKcal).toBeCloseTo(2000);
  });

  it("counts hard days that reached the carb minimum", () => {
    const days = [
      day(1, { hard: true, eatenCarbsG: 300 }),
      day(2, { hard: true, eatenCarbsG: 200 }),
      day(3, { hard: true, carbsMinG: null }),
      day(4, { hard: true, logged: false, eatenCarbsG: 0 }),
      day(5),
    ];
    expect(weeklyNutritionSummary(days, 70)?.hardDays).toEqual({ met: 1, total: 2 });
  });

  it("hardDays is null when there are no logged hard days", () => {
    expect(weeklyNutritionSummary([day(1), day(2), day(3)], 70)?.hardDays).toBeNull();
  });

  it("treats negative or non-finite eaten values as 0", () => {
    const s = weeklyNutritionSummary([day(1, { eatenKcal: Number.NaN }), day(2, { eatenKcal: -50 }), day(3, { eatenKcal: 3000 })], 70);
    expect(s?.avgKcal).toBeCloseTo(1000);
  });
});

describe("proteinSpreadObservation", () => {
  const meal = (slot: string, proteinG: number, lowConfidence = false): ProteinSpreadMeal => ({ slot, proteinG, lowConfidence });
  const lopsided = [meal("breakfast", 10), meal("lunch", 15), meal("dinner", 60)];
  const balanced = [meal("breakfast", 30), meal("lunch", 35), meal("dinner", 35)];

  it("fires when one meal dominates on most qualifying days", () => {
    expect(proteinSpreadObservation([lopsided, lopsided, lopsided, balanced, []])).toEqual({ days: 4, dominantDays: 3 });
  });

  it("stays silent with fewer than 4 qualifying days", () => {
    expect(proteinSpreadObservation([lopsided, lopsided, lopsided])).toBeNull();
    expect(proteinSpreadObservation([lopsided, lopsided, lopsided, [meal("breakfast", 5), meal("lunch", 80)]])).toBeNull();
  });

  it("stays silent when protein is balanced or the pattern is not on most days", () => {
    expect(proteinSpreadObservation([balanced, balanced, balanced, balanced])).toBeNull();
    expect(proteinSpreadObservation([lopsided, lopsided, balanced, balanced])).toBeNull();
  });

  it("ignores low-confidence items and non-finite or zero protein", () => {
    const guessed = [meal("breakfast", 10), meal("lunch", 15), meal("dinner", 60, true)];
    expect(proteinSpreadObservation([guessed, guessed, guessed, guessed])).toBeNull();
    const junk = [meal("breakfast", Number.NaN), meal("lunch", -5), meal("dinner", 0), meal("snack", 50)];
    expect(proteinSpreadObservation([junk, junk, junk, junk])).toBeNull();
  });

  it("sums items of the same meal and treats exactly 50% as not dominant", () => {
    const split = [meal("lunch", 20), meal("lunch", 20), meal("breakfast", 20), meal("dinner", 20)];
    expect(proteinSpreadObservation([split, split, split, split])).toBeNull();
  });
});

describe("loggingCoverage", () => {
  it("counts distinct logged days in the last 7 and 14 days and what the summary still needs", () => {
    expect(loggingCoverage([], "2026-12-06")).toEqual({ last7: 0, last14: 0, missingForSummary: 3 });
    const c = loggingCoverage(["2026-12-06", "2026-12-06", "2026-12-04", "2026-11-29", "2026-11-23"], "2026-12-06");
    expect(c).toEqual({ last7: 2, last14: 4, missingForSummary: 1 });
    expect(loggingCoverage(["2026-12-06", "2026-12-05", "2026-12-04"], "2026-12-06").missingForSummary).toBe(0);
  });

  it("uses the 7-day window boundary exactly and ignores future dates", () => {
    expect(loggingCoverage(["2026-11-30", "2026-11-29", "2026-12-07"], "2026-12-06")).toMatchObject({ last7: 1, last14: 2 });
  });
});

describe("weeklyNutritionSummary with an open day", () => {
  it("ignores today's partial log in averages and thresholds", () => {
    const days = [day(1), day(2), day(3), day(4, { open: true, eatenKcal: 400 })];
    const s = weeklyNutritionSummary(days, 70);
    expect(s?.loggedDays).toBe(3);
    expect(s?.totalDays).toBe(4);
    expect(s?.avgKcal).toBeCloseTo(2000);
    expect(s?.avgDiffKcal).toBeCloseTo(-200);
  });

  it("needs three finished days: two plus a partial today is not enough", () => {
    expect(weeklyNutritionSummary([day(1), day(2), day(3, { open: true, eatenKcal: 400 })], 70)).toBeNull();
  });
});

describe("loggingCoverageLine", () => {
  it("counts distinct logged days in the 7 days ending today", () => {
    expect(loggingCoverageLine(["2026-12-07", "2026-12-07", "2026-12-05", "2026-12-01"], "2026-12-07")).toEqual({ logged: 3, total: 7 });
  });
  it("ignores days outside the window", () => {
    expect(loggingCoverageLine(["2026-11-30", "2026-12-08"], "2026-12-07")).toBeNull();
  });
  it("is hidden with no logged days", () => {
    expect(loggingCoverageLine([], "2026-12-07")).toBeNull();
  });
});
