import { describe, expect, it } from "vitest";
import { addDays as addDaysCal, isoWeekday } from "./calendar";
import { IN_RANGE_TOLERANCE, carbsPerKgByDayType, gramsPerKg, MIN_LOGGED_DAYS_FOR_IN_RANGE, dayTypeIntake, daysInRange, loggingCoverage, loggingCoverageLine, summaryPending, type NutritionWeekDay, type ProteinSpreadMeal, proteinDistribution, proteinSpreadObservation, runRestDiffKind, runRestIntake, weekendPattern, partlyLoggedDays, weeklyMicros, fiberPer1000Kcal, weeklyNutritionSummary, weekEnergyLeft, proteinConsistency, PROTEIN_MET_RATIO } from "./nutrition-week";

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

describe("daysInRange", () => {
  const at = (n: number, eatenKcal: number, over: Partial<NutritionWeekDay> = {}) => day(n, { eatenKcal, targetKcal: 2000, ...over });

  it("counts days within the tolerance, inclusive at the boundary", () => {
    const lo = 2000 * (1 - IN_RANGE_TOLERANCE);
    const hi = 2000 * (1 + IN_RANGE_TOLERANCE);
    expect(daysInRange([at(1, lo), at(2, hi), at(3, lo - 1), at(4, hi + 1), at(5, 2000)])).toEqual({ within: 3, total: 5 });
  });

  it("is hidden below the minimum number of countable days", () => {
    expect(MIN_LOGGED_DAYS_FOR_IN_RANGE).toBe(4);
    expect(daysInRange([at(1, 2000), at(2, 2000), at(3, 2000)])).toBeNull();
    expect(daysInRange([at(1, 2000), at(2, 2000), at(3, 2000), at(4, 2000)])).toEqual({ within: 4, total: 4 });
  });

  it("leaves unlogged, open and target-less days out of the denominator", () => {
    const days = [at(1, 2000), at(2, 2000), at(3, 1000), at(4, 2000), at(5, 0, { logged: false }), at(6, 1000, { open: true }), at(7, 2000, { targetKcal: null })];
    expect(daysInRange(days)).toEqual({ within: 3, total: 4 });
  });

  it("is null without any target", () => {
    expect(daysInRange([1, 2, 3, 4, 5].map((n) => at(n, 2000, { targetKcal: null })))).toBeNull();
  });

  it("accepts a custom tolerance and is exposed on the weekly summary", () => {
    const days = [at(1, 1850), at(2, 2000), at(3, 2150), at(4, 2400)];
    expect(daysInRange(days, 0.05)).toEqual({ within: 1, total: 4 });
    expect(daysInRange(days, 0.1)).toEqual({ within: 3, total: 4 });
    expect(weeklyNutritionSummary(days, 70)?.inRange).toEqual({ within: 3, total: 4 });
    expect(weeklyNutritionSummary(days.slice(0, 3), 70)?.inRange).toBeNull();
  });
});

describe("weekendPattern", () => {
  // 2026-11-02 is a Monday; 4 weeks = 28 days, Sat/Sun are every 6th/7th day.
  const mk = (kcal: (wd: number) => number, skip: (date: string) => boolean = () => false) =>
    Array.from({ length: 28 }, (_, i) => {
      const date = addDaysCal("2026-11-02", i);
      return { date, logged: !skip(date), eatenKcal: kcal(isoWeekday(date)) };
    });

  it("reports a higher weekend with named values", () => {
    const r = weekendPattern(mk((wd) => (wd >= 6 ? 2600 : 2000)));
    expect(r).toEqual({ weekendDays: 8, weekdayDays: 20, weekendAvgKcal: 2600, weekdayAvgKcal: 2000, diffPct: 30 });
  });
  it("reports a lower weekend as a negative difference", () => {
    expect(weekendPattern(mk((wd) => (wd >= 6 ? 1500 : 2000)))?.diffPct).toBe(-25);
  });
  it("is null below the difference threshold, and exactly at it passes", () => {
    expect(weekendPattern(mk((wd) => (wd >= 6 ? 2290 : 2000)))).toBeNull(); // +14.5%
    expect(weekendPattern(mk((wd) => (wd >= 6 ? 2300 : 2000)))?.diffPct).toBe(15);
  });
  it("never counts unlogged days as zero and needs enough weekend days", () => {
    const sat = (d: string) => isoWeekday(d) === 7; // drop all Sundays -> 4 weekend days left, still >= 3
    expect(weekendPattern(mk((wd) => (wd >= 6 ? 2600 : 2000), sat))?.weekendAvgKcal).toBe(2600);
    const fewWeekend = (d: string) => isoWeekday(d) >= 6 && d > "2026-11-09";
    expect(weekendPattern(mk((wd) => (wd >= 6 ? 2600 : 2000), fewWeekend))).toBeNull(); // 2 weekend days
  });
  it("needs 8 logged weekdays", () => {
    const kcal = (wd: number) => (wd >= 6 ? 2600 : 2000);
    expect(weekendPattern(mk(kcal, (d) => isoWeekday(d) <= 5 && d > "2026-11-10"))).toBeNull(); // 7 weekdays
    expect(weekendPattern(mk(kcal, (d) => isoWeekday(d) <= 5 && d > "2026-11-11"))).not.toBeNull(); // 8 weekdays
  });
});

describe("proteinDistribution", () => {
  const m = (slot: string, proteinG: number, lowConfidence = false): ProteinSpreadMeal => ({ slot, proteinG, lowConfidence });

  it("sums grams per slot and flags one slot above 60%", () => {
    const out = proteinDistribution([m("lunch", 40), m("lunch", 20), m("dinner", 20), m("breakfast", 20)], true);
    expect(out?.totalG).toBe(100);
    expect(out?.bySlot).toEqual([{ slot: "lunch", proteinG: 60 }, { slot: "dinner", proteinG: 20 }, { slot: "breakfast", proteinG: 20 }]);
    expect(out?.dominant).toBeNull(); // exactly 60% is not flagged
    expect(proteinDistribution([m("lunch", 61), m("dinner", 39)], true)?.dominant).toEqual({ slot: "lunch", sharePct: 61 });
  });

  it("does not flag a day with fewer than 2 meals or under 40 g", () => {
    expect(proteinDistribution([m("lunch", 80)], true)?.dominant).toBeNull();
    expect(proteinDistribution([m("lunch", 30), m("dinner", 9)], true)?.dominant).toBeNull(); // 39 g
    expect(proteinDistribution([m("lunch", 30), m("dinner", 10)], true)?.dominant).toEqual({ slot: "lunch", sharePct: 75 }); // 40 g
  });

  it("counts meals reaching a useful portion (20 g), also on a day that is not over", () => {
    expect(proteinDistribution([m("breakfast", 19.9), m("lunch", 20), m("dinner", 35)], false)?.usefulMeals).toBe(2);
    expect(proteinDistribution([m("breakfast", 10), m("lunch", 12)], true)?.usefulMeals).toBe(0);
    expect(proteinDistribution([m("lunch", 12), m("lunch", 12)], true)?.usefulMeals).toBe(1); // slots add up
  });

  it("never judges a day that is not over", () => {
    const out = proteinDistribution([m("breakfast", 70), m("lunch", 10)], false);
    expect(out?.totalG).toBe(80);
    expect(out?.dominant).toBeNull();
  });

  it("ignores low-confidence items and invalid grams; no protein -> null", () => {
    expect(proteinDistribution([m("lunch", 50, true), m("dinner", 30), m("snack", 20)], true)?.dominant).toBeNull();
    expect(proteinDistribution([m("lunch", Number.NaN), m("dinner", -5)], true)).toBeNull();
    expect(proteinDistribution([], true)).toBeNull();
  });
});

describe("weeklyMicros", () => {
  const mk = (fiberG: number | null, sodiumMg: number | null, extra: Partial<NutritionWeekDay> = {}): NutritionWeekDay => ({
    date: "2026-12-01", logged: true, eatenKcal: 2000, eatenProteinG: 100, eatenCarbsG: 250, targetKcal: null, hard: false, carbsMinG: null, fiberG, sodiumMg, ...extra,
  });
  it("averages days that have values and reports how many", () => {
    const r = weeklyMicros([mk(20, 2000), mk(30, 2500), mk(25, null), mk(15, 1500), mk(null, null), mk(10, 3000)]);
    expect(r.fiber).toEqual({ avgG: 20, days: 5, referenceG: 25, per1000Kcal: 10 });
    expect(r.sodium).toEqual({ avgMg: 2250, days: 4, referenceMg: 2300 });
  });
  it("is null per nutrient with fewer than 4 days of values, never zero-filled", () => {
    const r = weeklyMicros([mk(20, 2000), mk(30, null), mk(25, null), mk(null, 1500), mk(null, null)]);
    expect(r.fiber).toBeNull();
    expect(r.sodium).toBeNull();
  });
  it("ignores unlogged and open days", () => {
    const r = weeklyMicros([mk(20, 2000), mk(20, 2000), mk(20, 2000), mk(20, 2000, { logged: false }), mk(20, 2000, { open: true })]);
    expect(r.fiber).toBeNull();
  });
});

describe("dayTypeIntake", () => {
  const mk = (n: number, kcal: number, hard: boolean) => Array.from({ length: n }, () => ({ logged: true, eatenKcal: kcal, hard }));
  it("compares hard and easy logged days", () => {
    expect(dayTypeIntake([...mk(4, 2500, true), ...mk(5, 2200, false)])).toEqual({ hardDays: 4, easyDays: 5, hardAvgKcal: 2500, easyAvgKcal: 2200, diffKcal: 300 });
    expect(dayTypeIntake([...mk(3, 1900, true), ...mk(3, 2200, false)])?.diffKcal).toBe(-300);
  });
  it("needs 3 logged days in each group", () => {
    expect(dayTypeIntake([...mk(2, 2800, true), ...mk(6, 2200, false)])).toBeNull();
    expect(dayTypeIntake([...mk(6, 2800, true), ...mk(2, 2200, false)])).toBeNull();
  });
  it("leaves out unlogged, open and zero-kcal days", () => {
    const noise = [{ logged: false, eatenKcal: 0, hard: true }, { logged: true, open: true, eatenKcal: 300, hard: false }, { logged: true, eatenKcal: 0, hard: true }];
    expect(dayTypeIntake([...mk(3, 2500, true), ...mk(3, 2200, false), ...noise])?.hardDays).toBe(3);
    expect(dayTypeIntake([...mk(2, 2500, true), ...mk(3, 2200, false), ...noise])).toBeNull();
  });
  it("stays silent for ties and differences under 5%", () => {
    expect(dayTypeIntake([...mk(3, 2200, true), ...mk(3, 2200, false)])).toBeNull();
    expect(dayTypeIntake([...mk(3, 2300, true), ...mk(3, 2200, false)])).toBeNull();
    expect(dayTypeIntake([...mk(3, 2310, true), ...mk(3, 2200, false)])).not.toBeNull();
  });
});

describe("runRestIntake", () => {
  const mk = (n: number, kcal: number, carbs: number, protein: number, run: boolean) =>
    Array.from({ length: n }, () => ({ logged: true, eatenKcal: kcal, eatenCarbsG: carbs, eatenProteinG: protein, run }));
  it("compares kcal, carbs and protein on run and rest days", () => {
    expect(runRestIntake([...mk(4, 2600, 340, 130, true), ...mk(5, 2200, 250, 120, false)])).toEqual({
      runDays: 4,
      restDays: 5,
      run: { kcal: 2600, carbsG: 340, proteinG: 130 },
      rest: { kcal: 2200, carbsG: 250, proteinG: 120 },
      diff: { kcal: 400, carbsG: 90, proteinG: 10 },
    });
  });
  it("reports a negative difference and a tie without hiding the card", () => {
    expect(runRestIntake([...mk(3, 1900, 200, 100, true), ...mk(3, 2200, 250, 110, false)])?.diff.kcal).toBe(-300);
    expect(runRestIntake([...mk(3, 2200, 250, 110, true), ...mk(3, 2200, 250, 110, false)])?.diff).toEqual({ kcal: 0, carbsG: 0, proteinG: 0 });
  });
  it("needs 3 counted days in each group", () => {
    expect(runRestIntake([...mk(2, 2600, 340, 130, true), ...mk(6, 2200, 250, 120, false)])).toBeNull();
    expect(runRestIntake([...mk(6, 2600, 340, 130, true), ...mk(2, 2200, 250, 120, false)])).toBeNull();
    expect(runRestIntake([])).toBeNull();
  });
  it("leaves out unlogged, open and zero-kcal days", () => {
    const noise = [
      { logged: false, eatenKcal: 0, eatenCarbsG: 0, eatenProteinG: 0, run: true },
      { logged: true, open: true, eatenKcal: 300, eatenCarbsG: 30, eatenProteinG: 10, run: false },
      { logged: true, eatenKcal: 0, eatenCarbsG: 0, eatenProteinG: 0, run: true },
    ];
    expect(runRestIntake([...mk(3, 2600, 340, 130, true), ...mk(3, 2200, 250, 120, false), ...noise])?.runDays).toBe(3);
    expect(runRestIntake([...mk(2, 2600, 340, 130, true), ...mk(3, 2200, 250, 120, false), ...noise])).toBeNull();
  });
});

describe("runRestDiffKind", () => {
  it("reads a difference under 50 kcal as the same, on both sides of zero", () => {
    expect(runRestDiffKind(0)).toBe("same");
    expect(runRestDiffKind(49)).toBe("same");
    expect(runRestDiffKind(-49)).toBe("same");
  });
  it("switches at exactly 50 kcal", () => {
    expect(runRestDiffKind(50)).toBe("more");
    expect(runRestDiffKind(-50)).toBe("less");
    expect(runRestDiffKind(320)).toBe("more");
  });
  it("treats a non-finite value as the same, never a claim", () => {
    expect(runRestDiffKind(Number.NaN)).toBe("same");
    expect(runRestDiffKind(Number.POSITIVE_INFINITY)).toBe("same");
  });
});

describe("proteinConsistency", () => {
  const p = (n: number, eaten: number, over: Partial<NutritionWeekDay> = {}) => day(n, { eatenProteinG: eaten, targetProteinG: 120, ...over });

  it("counts every logged day when all reach the threshold", () => {
    expect(proteinConsistency([p(1, 120), p(2, 130), p(3, 110)])).toEqual({ met: 3, total: 3 });
  });
  it("counts none when all are below the threshold", () => {
    expect(proteinConsistency([p(1, 60), p(2, 100), p(3, 0)])).toEqual({ met: 0, total: 3 });
  });
  it("treats exactly 90% as met and just under as not met", () => {
    expect(PROTEIN_MET_RATIO).toBe(0.9);
    expect(proteinConsistency([p(1, 108), p(2, 107.9)])).toEqual({ met: 1, total: 2 });
  });
  it("leaves unlogged and open days out of the denominator (partial logging)", () => {
    const days = [p(1, 120), p(2, 120, { logged: false }), p(3, 50), p(4, 10, { open: true })];
    expect(proteinConsistency(days)).toEqual({ met: 1, total: 2 });
  });
  it("is null without a protein target on any day", () => {
    expect(proteinConsistency([day(1), day(2, { targetProteinG: null }), day(3, { targetProteinG: 0 })])).toBeNull();
  });
  it("is null with no data", () => {
    expect(proteinConsistency([])).toBeNull();
    expect(proteinConsistency([p(1, 120, { logged: false })])).toBeNull();
  });
  it("ignores non-finite intake instead of counting it", () => {
    expect(proteinConsistency([p(1, Number.NaN), p(2, 120)])).toEqual({ met: 1, total: 2 });
  });
  it("is part of the weekly summary", () => {
    const s = weeklyNutritionSummary([p(1, 120), p(2, 120), p(3, 40)], 70);
    expect(s?.proteinDays).toEqual({ met: 2, total: 3 });
    expect(weeklyNutritionSummary([day(1), day(2), day(3)], 70)?.proteinDays).toBeNull();
  });
});

describe("partlyLoggedDays", () => {
  const low = (n: number, over: Partial<NutritionWeekDay> = {}) => day(n, { eatenKcal: 800, targetKcal: 2200, mealCount: 1, ...over });
  const full = (n: number) => day(n, { mealCount: 4 });

  it("is 0 when no day looks partly logged", () => {
    expect(partlyLoggedDays([full(1), full(2), full(3)])).toBe(0);
    expect(weeklyNutritionSummary([full(1), full(2), full(3)], 70)?.partialDays).toBe(0);
  });
  it("counts one and several partly logged days", () => {
    expect(partlyLoggedDays([low(1), full(2), full(3)])).toBe(1);
    const s = weeklyNutritionSummary([low(1), low(2), full(3), full(4)], 70);
    expect(s?.partialDays).toBe(2);
    // the averages are unchanged: the flagged days still count
    expect(s?.loggedDays).toBe(4);
  });
  it("ignores open, unlogged, targetless and unknown-meal-count days", () => {
    expect(partlyLoggedDays([low(1, { open: true })])).toBe(0);
    expect(partlyLoggedDays([low(1, { logged: false })])).toBe(0);
    expect(partlyLoggedDays([low(1, { targetKcal: null })])).toBe(0);
    expect(partlyLoggedDays([low(1, { mealCount: undefined })])).toBe(0);
    expect(partlyLoggedDays([low(1, { mealCount: 3 })])).toBe(0);
  });
  it("never throws on odd numbers", () => {
    expect(partlyLoggedDays([low(1, { eatenKcal: Number.NaN }), low(2, { targetKcal: Number.POSITIVE_INFINITY })])).toBeLessThanOrEqual(1);
  });
});

describe("weekEnergyLeft", () => {
  const week = (over: (n: number) => Partial<NutritionWeekDay> = () => ({})) => [1, 2, 3, 4, 5, 6, 7].map((n) => day(n, over(n)));

  it("is the week's target minus what was logged, with coverage", () => {
    const days = week((n) => (n <= 4 ? {} : { logged: false, eatenKcal: 0 }));
    expect(weekEnergyLeft(days)).toEqual({ targetKcal: 15400, eatenKcal: 8000, leftKcal: 7400, loggedDays: 4, totalDays: 7 });
  });

  it("goes negative when more than the week's target was logged", () => {
    expect(weekEnergyLeft(week(() => ({ eatenKcal: 2500 })))?.leftKcal).toBe(15400 - 17500);
  });

  it("uses the mean of known targets for days without one, and is null without any target or days", () => {
    const days = week((n) => (n === 7 ? { targetKcal: null } : n === 6 ? { targetKcal: 0 } : {}));
    expect(weekEnergyLeft(days)?.targetKcal).toBe(15400);
    expect(weekEnergyLeft(week(() => ({ targetKcal: null })))).toBeNull();
    expect(weekEnergyLeft([])).toBeNull();
  });

  it("counts the open day's logged food and ignores non-finite kcal", () => {
    const days = week((n) => (n === 7 ? { open: true, eatenKcal: 500 } : n === 1 ? { eatenKcal: Number.NaN } : {}));
    expect(weekEnergyLeft(days)?.eatenKcal).toBe(5 * 2000 + 500);
  });

  it("is attached to the weekly summary only when the summary itself is shown", () => {
    expect(weeklyNutritionSummary(week())?.energyLeft?.totalDays).toBe(7);
    expect(weeklyNutritionSummary(week((n) => (n > 2 ? { logged: false } : {})))).toBeNull();
  });
});

describe("fiberPer1000Kcal", () => {
  const d = (fiberG: number | null, eatenKcal: number, extra: Partial<NutritionWeekDay> = {}): NutritionWeekDay => ({
    date: "2026-12-01", logged: true, eatenKcal, eatenProteinG: 100, eatenCarbsG: 250, targetKcal: null, hard: false, carbsMinG: null, fiberG, ...extra,
  });
  it("is sum of fibre over sum of kcal ×1000 for a mixed week", () => {
    expect(fiberPer1000Kcal([d(24, 2000), d(36, 3000), d(12, 1500), d(30, 2500)])).toBe(11);
  });
  it("ignores days without fibre, unlogged and open days", () => {
    expect(fiberPer1000Kcal([d(20, 2000), d(20, 2000), d(20, 2000), d(null, 9000), d(50, 1000, { logged: false }), d(50, 1000, { open: true })])).toBe(10);
  });
  it("is null with fewer than 3 usable days", () => {
    expect(fiberPer1000Kcal([d(20, 2000), d(20, 2000), d(null, 2000)])).toBeNull();
  });
});

describe("summaryPending", () => {
  it("asks for the remaining days while the count is short", () => {
    expect(summaryPending(1, 1)).toEqual({ kind: "more", n: 2 });
    expect(summaryPending(2, 1)).toEqual({ kind: "more", n: 1 });
  });
  it("says tomorrow when today completes the count and the summary waits for it to close", () => {
    expect(summaryPending(3, 2)).toEqual({ kind: "tomorrow" });
    expect(summaryPending(4, 2)).toEqual({ kind: "tomorrow" });
  });
  it("never reports zero more days", () => {
    expect(summaryPending(3, 3)).toEqual({ kind: "more", n: 1 });
  });
});

describe("gramsPerKg", () => {
  it("rounds to one decimal", () => {
    expect(gramsPerKg(287, 70)).toBe(4.1);
    expect(gramsPerKg(112, 70)).toBe(1.6);
    expect(gramsPerKg(0, 70)).toBe(0);
  });
  it("is null without a valid weight or amount", () => {
    expect(gramsPerKg(100, null)).toBeNull();
    expect(gramsPerKg(100, undefined)).toBeNull();
    expect(gramsPerKg(100, 0)).toBeNull();
    expect(gramsPerKg(100, -70)).toBeNull();
    expect(gramsPerKg(100, Number.NaN)).toBeNull();
    expect(gramsPerKg(Number.NaN, 70)).toBeNull();
    expect(gramsPerKg(-5, 70)).toBeNull();
  });
});

describe("carbsPerKgByDayType", () => {
  const days = [
    day(1, { hard: true, eatenCarbsG: 420 }),
    day(2, { hard: true, eatenCarbsG: 392 }),
    day(3, { eatenCarbsG: 280 }),
    day(4, { eatenCarbsG: 266 }),
    day(5, { eatenCarbsG: 273 }),
  ];
  it("averages hard days and the rest separately in g/kg", () => {
    expect(carbsPerKgByDayType(days, 70)).toEqual({ hardDays: 2, otherDays: 3, hardGPerKg: 5.8, otherGPerKg: 3.9 });
  });
  it("leaves out the open day and unlogged days", () => {
    const withOpen = [...days, day(6, { hard: true, open: true, eatenCarbsG: 10 }), day(7, { logged: false, eatenCarbsG: 0 })];
    expect(carbsPerKgByDayType(withOpen, 70)).toEqual(carbsPerKgByDayType(days, 70));
  });
  it("needs 2 days in each group", () => {
    expect(carbsPerKgByDayType([day(1, { hard: true }), day(2), day(3)], 70)).toBeNull();
    expect(carbsPerKgByDayType([day(1, { hard: true }), day(2, { hard: true }), day(3)], 70)).toBeNull();
    expect(carbsPerKgByDayType([day(1, { hard: true }), day(2, { hard: true }), day(3), day(4)], 70)).not.toBeNull();
  });
  it("is null without a valid weight", () => {
    expect(carbsPerKgByDayType(days, null)).toBeNull();
    expect(carbsPerKgByDayType(days, 0)).toBeNull();
  });
});
