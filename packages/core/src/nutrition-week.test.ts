import { describe, expect, it } from "vitest";
import { type NutritionWeekDay, weeklyNutritionSummary } from "./nutrition-week";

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
