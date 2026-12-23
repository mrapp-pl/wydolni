import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { weeklyNutritionSummary, type NutritionWeekDay } from "./nutrition-week";
import { OBSERVATION_RULES as R, hardDayPairs, loadChangeVsPrev, loadRampPct, sleepChangeVsPrev, longRunDominance, longRunJump, observationTextKey, sleepBelowBaseline, trainingStreakDays, trendsObservations, weekObservations, weeklyLoadTotals } from "./week-observations";
import type { WeightTrend } from "./wellness";

const base = { loggedDays: 5 };
const rules = (i: Parameters<typeof weekObservations>[0]) => weekObservations(i).map((o) => o.rule);
const weight = (changeKg: number | null, lossTooFast = false): WeightTrend => ({ points: [], average: null, changeKg, lossTooFast });

describe("weekObservations", () => {
  it("is silent on thin data", () => {
    expect(weekObservations({ loggedDays: R.minLoggedDays - 1, acuteChronic: 2, runDays: 5 })).toEqual([]);
    expect(weekObservations({ loggedDays: Number.NaN, acuteChronic: 2 })).toEqual([]);
  });

  it("is silent with nothing notable", () => {
    expect(weekObservations(base)).toEqual([]);
  });

  it("volume: fires at ±30%, silent just inside, ignores tiny previous weeks", () => {
    expect(rules({ ...base, volume: { km: 39, prevKm: 30 } })).toEqual(["VOLUME_UP"]);
    expect(rules({ ...base, volume: { km: 38.9, prevKm: 30 } })).toEqual([]);
    expect(rules({ ...base, volume: { km: 21, prevKm: 30 } })).toEqual(["VOLUME_DOWN"]);
    expect(rules({ ...base, volume: { km: 21.1, prevKm: 30 } })).toEqual([]);
    expect(rules({ ...base, volume: { km: 20, prevKm: 4 } })).toEqual([]);
    expect(rules({ ...base, volume: { km: 20, prevKm: null } })).toEqual([]);
    expect(weekObservations({ ...base, volume: { km: 39, prevKm: 30 } })[0]).toEqual({
      rule: "VOLUME_UP", messageKey: "weekObs.VOLUME_UP", params: { pct: 30, km: "39", prevKm: "30" },
    });
  });

  it("load: spike above 1.5, steady in 0.8-1.3, silent in between and below", () => {
    expect(rules({ ...base, acuteChronic: 1.51 })).toEqual(["LOAD_SPIKE"]);
    expect(rules({ ...base, acuteChronic: 1.5 })).toEqual([]);
    expect(rules({ ...base, acuteChronic: 1.3 })).toEqual(["LOAD_STEADY"]);
    expect(rules({ ...base, acuteChronic: 0.8 })).toEqual(["LOAD_STEADY"]);
    expect(rules({ ...base, acuteChronic: 0.79 })).toEqual([]);
    expect(rules({ ...base, acuteChronic: null })).toEqual([]);
  });

  it("consistency: from 3 runs", () => {
    expect(rules({ ...base, runDays: 2 })).toEqual([]);
    expect(rules({ ...base, runDays: 3 })).toEqual(["CONSISTENT"]);
  });

  it("nutrition: needs 3 logged days; under, over and on target at the band edges", () => {
    const n = (avgKcal: number, loggedDays = 3) => ({ ...base, nutrition: { loggedDays, avgKcal, targetKcal: 2000 } });
    expect(rules(n(1799))).toEqual(["NUTRITION_UNDER"]);
    expect(rules(n(1800))).toEqual(["NUTRITION_ON_TARGET"]);
    expect(rules(n(2200))).toEqual(["NUTRITION_ON_TARGET"]);
    expect(rules(n(2201))).toEqual(["NUTRITION_OVER"]);
    expect(rules(n(1500, 2))).toEqual([]);
    expect(rules({ ...base, nutrition: { loggedDays: 5, avgKcal: 1500, targetKcal: 0 } })).toEqual([]);
  });

  it("weight: change from 0.5 kg, fast loss ranks above plain change", () => {
    expect(rules({ ...base, weight: weight(-0.4) })).toEqual([]);
    expect(rules({ ...base, weight: weight(0.5) })).toEqual(["WEIGHT_CHANGE"]);
    expect(rules({ ...base, weight: weight(-0.8, true) })).toEqual(["WEIGHT_LOSS_FAST"]);
    expect(rules({ ...base, weight: weight(null) })).toEqual([]);
  });

  it("ranks by priority and returns at most 3", () => {
    const all = weekObservations({
      ...base,
      volume: { km: 50, prevKm: 30 },
      acuteChronic: 1.6,
      runDays: 4,
      nutrition: { loggedDays: 4, avgKcal: 1500, targetKcal: 2000 },
      weight: weight(-0.8, true),
    });
    expect(all.map((o) => o.rule)).toEqual(["LOAD_SPIKE", "WEIGHT_LOSS_FAST", "NUTRITION_UNDER"]);
  });
});

import { nutritionWeekObservations } from "./week-observations";

describe("nutritionWeekObservations", () => {
  const summary = { loggedDays: 5, avgKcal: 2000, avgTargetKcal: 2000 };
  it("maps one firing rule and keeps priority order", () => {
    const o = nutritionWeekObservations({ summary: { ...summary, avgKcal: 1500 }, runs: { km: 40, prevKm: 20, runDays: 4 } });
    expect(o.map((x) => x.rule)).toEqual(["NUTRITION_UNDER", "VOLUME_UP", "CONSISTENT"]);
    expect(o[1]!.params).toMatchObject({ pct: 100, km: "40", prevKm: "20" });
  });
  it("is empty with thin data", () => {
    expect(nutritionWeekObservations({ summary: { ...summary, loggedDays: 2 }, runs: { km: 40, prevKm: 20, runDays: 4 } })).toEqual([]);
  });
  it("skips nutrition without a target and volume without a previous week", () => {
    const o = nutritionWeekObservations({ summary: { ...summary, avgTargetKcal: null }, runs: { km: 40, prevKm: null, runDays: 1 } });
    expect(o).toEqual([]);
  });
});

describe("trendsObservations", () => {
  const today = "2026-12-06";
  const run = (date: string, distanceKm: number) => ({ date, distanceKm, durationS: distanceKm * 360 });

  it("is empty when fewer than 3 days have data", () => {
    expect(trendsObservations({ days: [], runs: [run("2026-12-05", 10)], today })).toEqual([]);
  });

  it("notes a volume jump and consistency from runs only", () => {
    const runs = [run("2026-11-30", 5), run("2026-12-02", 10), run("2026-12-04", 10), run("2026-12-06", 5), run("2026-11-25", 10), run("2026-11-27", 10)];
    const found = trendsObservations({ days: [], runs, today });
    expect(found.map((o) => o.rule)).toEqual(expect.arrayContaining(["VOLUME_UP", "CONSISTENT_7D"]));
    expect(found.find((o) => o.rule === "VOLUME_UP")?.params).toMatchObject({ km: "30", prevKm: "20", pct: 50 });
  });

  it("uses weight rows and ignores days outside the window", () => {
    const days = [
      { day: "2026-12-01", weightKg: 80 },
      { day: "2026-12-04", weightKg: 79 },
      { day: "2026-12-05", steps: 8000 },
      { day: "2026-11-01", weightKg: 90 },
    ];
    const found = trendsObservations({ days, runs: [], today });
    expect(found.map((o) => o.rule)).toEqual(["WEIGHT_CHANGE"]);
    expect(found[0]?.params.changeKg).toBe("−1");
  });

  it("returns at most 3 observations", () => {
    const runs = ["2026-11-10", "2026-11-14", "2026-11-18", "2026-11-22", "2026-11-26", "2026-12-01", "2026-12-03", "2026-12-05", "2026-12-06"].map((d) => run(d, 12));
    const days = [{ day: "2026-12-01", weightKg: 80 }, { day: "2026-12-05", weightKg: 78 }];
    expect(trendsObservations({ days, runs, today }).length).toBeLessThanOrEqual(3);
  });
});

describe("load ramp", () => {
  const ramp = (weeklyLoads: (number | null)[]) => rules({ loggedDays: 5, weeklyLoads });
  it("fires after 3 rises above 10% and reports the total rise", () => {
    expect(ramp([100, 111, 124, 138])).toEqual(["LOAD_RAMP"]);
    expect(loadRampPct([100, 111, 124, 138])).toBe(38);
    expect(weekObservations({ loggedDays: 5, weeklyLoads: [100, 111, 124, 138] })[0]).toEqual({
      rule: "LOAD_RAMP", messageKey: "weekObs.LOAD_RAMP", params: { weeks: 3, pct: 38 },
    });
  });
  it("is silent for flat, exactly-10% and two-week rises", () => {
    expect(ramp([100, 100, 100, 100])).toEqual([]);
    expect(ramp([100, 110, 121, 133.1])).toEqual([]);
    expect(ramp([100, 90, 100, 112])).toEqual([]);
  });
  it("is silent after a deload week in the series", () => {
    expect(ramp([140, 100, 111, 124, 138])).toEqual([]);
    expect(ramp([100, 112, 125, 140, 100])).toEqual([]);
  });
  it("needs 4 weeks and no missing weeks", () => {
    expect(ramp([100, 112, 125])).toEqual([]);
    expect(ramp([])).toEqual([]);
    expect(ramp([100, null, 125, 140])).toEqual([]);
    expect(ramp([100, 112, 0, 140])).toEqual([]);
    expect(loadRampPct(undefined)).toBeNull();
  });
  it("uses only the last 4 weeks for the rise and respects the 3-observation cap", () => {
    expect(ramp([200, 100, 112, 125, 140])).toEqual([]);
    const all = weekObservations({
      loggedDays: 5, weeklyLoads: [100, 112, 125, 140], acuteChronic: 1.6, runDays: 4,
      volume: { km: 40, prevKm: 20 }, nutrition: { loggedDays: 4, avgKcal: 1500, targetKcal: 2000 },
    });
    expect(all).toHaveLength(3);
    expect(all.map((o) => o.rule)).toEqual(["LOAD_SPIKE", "LOAD_RAMP", "NUTRITION_UNDER"]);
  });
});

describe("weeklyLoadTotals", () => {
  const a = (date: string, durationS: number) => ({ date, durationS, rpe: 5, sport: "run" });
  it("sums minutes × RPE per Monday-based week and marks empty weeks null", () => {
    expect(weeklyLoadTotals([a("2026-11-09", 3600), a("2026-11-15", 1800), a("2026-11-23", 3600)], "2026-11-09", 3)).toEqual([450, null, 300]);
  });
});

describe("PROTEIN_SPREAD observation", () => {
  const summary = { loggedDays: 5, avgKcal: 2000, avgTargetKcal: null };
  it("is added when the spread result is present and absent otherwise", () => {
    const withSpread = nutritionWeekObservations({ summary, runs: { km: 0, prevKm: null, runDays: 0 }, proteinSpread: { days: 5, dominantDays: 4 } });
    expect(withSpread.map((o) => o.rule)).toEqual(["PROTEIN_SPREAD"]);
    expect(withSpread[0]?.params).toEqual({ days: 5, dominantDays: 4 });
    expect(nutritionWeekObservations({ summary, runs: { km: 0, prevKm: null, runDays: 0 }, proteinSpread: null })).toEqual([]);
  });
});

describe("nutrition observations and an open day", () => {
  const d = (n: number, over: Partial<NutritionWeekDay> = {}): NutritionWeekDay => ({ date: `2026-12-0${n}`, logged: true, eatenKcal: 2200, eatenProteinG: 120, eatenCarbsG: 250, targetKcal: 2200, hard: false, carbsMinG: null, ...over });
  const rulesFor = (days: NutritionWeekDay[]) => {
    const summary = weeklyNutritionSummary(days, 70);
    return summary ? nutritionWeekObservations({ summary, runs: { km: 0, prevKm: null, runDays: 0 } }).map((o) => o.rule) : [];
  };

  it("three full days plus a partial today give no NUTRITION_UNDER", () => {
    expect(rulesFor([d(1), d(2), d(3), d(4, { open: true, eatenKcal: 400 })])).not.toContain("NUTRITION_UNDER");
  });

});

describe("hardDayPairs", () => {
  const today = "2026-12-07";
  const long = (date: string) => ({ date, durationMin: 90 });
  const easy = (date: string) => ({ date, durationMin: 30, rpe: 3 });

  it("counts a pair of hard days in a row", () => {
    expect(hardDayPairs([long("2026-12-05"), long("2026-12-06")], today)).toBe(1);
  });

  it("a triple is two pairs", () => {
    expect(hardDayPairs([long("2026-12-04"), long("2026-12-05"), long("2026-12-06")], today)).toBe(2);
  });

  it("a rest or easy day in between breaks the pair", () => {
    expect(hardDayPairs([long("2026-12-04"), long("2026-12-06")], today)).toBe(0);
    expect(hardDayPairs([long("2026-12-04"), easy("2026-12-05"), long("2026-12-06")], today)).toBe(0);
  });

  it("ignores sessions of unknown intensity and two sessions on one day count once", () => {
    expect(hardDayPairs([long("2026-12-05"), { date: "2026-12-06", durationMin: 0 }], today)).toBe(0);
    expect(hardDayPairs([long("2026-12-05"), long("2026-12-05"), long("2026-12-06")], today)).toBe(1);
  });

  it("empty history and the 14-day window edge", () => {
    expect(hardDayPairs([], today)).toBe(0);
    expect(hardDayPairs([long("2026-11-24"), long("2026-11-25")], today)).toBe(1);
    expect(hardDayPairs([long("2026-11-23"), long("2026-11-24")], today)).toBe(0);
  });

  it("feeds the observation only when at least one pair exists", () => {
    expect(rules({ ...base, hardDayPairs: 0 })).toEqual([]);
    expect(weekObservations({ ...base, hardDayPairs: 2 })[0]).toEqual({
      rule: "HARD_DAYS_BACK_TO_BACK", messageKey: "weekObs.HARD_DAYS_BACK_TO_BACK", params: { pairs: 2 },
    });
  });
});

describe("trainingStreakDays and NO_REST_DAYS", () => {
  const today = "2026-12-07";
  const run = (n: number, from = today) => Array.from({ length: n }, (_, i) => addDays(from, -i));

  it("counts consecutive days back from today, or from yesterday when today is empty", () => {
    expect(trainingStreakDays(run(7), today)).toBe(7);
    expect(trainingStreakDays(run(7, "2026-12-06"), today)).toBe(7);
    expect(trainingStreakDays([], today)).toBe(0);
  });

  it("a gap day resets the streak and a streak ended 2+ days ago is 0", () => {
    expect(trainingStreakDays([...run(3), ...run(5, "2026-12-03")], today)).toBe(3);
    expect(trainingStreakDays(run(9, "2026-12-05"), today)).toBe(0);
  });

  it("counts several activities on one day once", () => {
    expect(trainingStreakDays([today, today, "2026-12-06"], today)).toBe(2);
  });

  it("fires from 7 days, not at 6", () => {
    expect(rules({ ...base, trainingStreak: R.noRestStreakDays - 1 })).toEqual([]);
    expect(weekObservations({ ...base, trainingStreak: 7 })[0]).toEqual({
      rule: "NO_REST_DAYS", messageKey: "weekObs.NO_REST_DAYS", params: { days: 7 },
    });
  });

  it("ranks after hard-day pairs and the cap of 3 holds", () => {
    const out = weekObservations({ ...base, trainingStreak: 9, hardDayPairs: 1, acuteChronic: 1.6, runDays: 5 });
    expect(out.map((o) => o.rule)).toEqual(["LOAD_SPIKE", "HARD_DAYS_BACK_TO_BACK", "NO_REST_DAYS"]);
  });

  it("feeds trendsObservations from runs", () => {
    const runs = run(8).map((date) => ({ date, distanceKm: 3, durationS: 1200 }));
    const out = trendsObservations({ days: [], runs, today });
    expect(out.some((o) => o.rule === "NO_REST_DAYS" && o.params.days === 8)).toBe(true);
  });
});

describe("weekend pattern observations", () => {
  const summary = { loggedDays: 5, avgKcal: 2000, avgTargetKcal: null };
  const runs = { km: 0, prevKm: null, runDays: 0 };
  const base = { weekendDays: 8, weekdayDays: 20, weekendAvgKcal: 2600, weekdayAvgKcal: 2000 };
  it("adds WEEKEND_HIGHER / WEEKEND_LOWER with absolute percent", () => {
    const hi = nutritionWeekObservations({ summary, runs, weekendPattern: { ...base, diffPct: 30 } });
    expect(hi.map((o) => o.rule)).toEqual(["WEEKEND_HIGHER"]);
    expect(hi[0]?.params).toEqual({ pct: 30, weekendKcal: 2600, weekdayKcal: 2000 });
    const lo = nutritionWeekObservations({ summary, runs, weekendPattern: { ...base, weekendAvgKcal: 1500, diffPct: -25 } });
    expect(lo.map((o) => o.rule)).toEqual(["WEEKEND_LOWER"]);
    expect(lo[0]?.params.pct).toBe(25);
  });
  it("is absent without a pattern", () => {
    expect(nutritionWeekObservations({ summary, runs, weekendPattern: null })).toEqual([]);
  });
});

describe("longRunDominance", () => {
  it("fires strictly above 50% of the week's distance", () => {
    expect(longRunDominance([10, 5, 4], true)).toEqual({ sharePct: 53, longestKm: 10, totalKm: 19 });
    expect(longRunDominance([10, 5, 5], true)).toBeNull(); // exactly 50%
    expect(longRunDominance([10.1, 5, 5], true)).not.toBeNull();
  });

  it("needs at least 3 runs and a finished week", () => {
    expect(longRunDominance([20, 3], true)).toBeNull();
    expect(longRunDominance([20, 3, 2], false)).toBeNull();
    expect(longRunDominance([], true)).toBeNull();
  });

  it("ignores invalid distances", () => {
    expect(longRunDominance([12, 0, Number.NaN, -3], true)).toBeNull();
    expect(longRunDominance([12, 3, 2, Number.NaN], true)?.sharePct).toBe(71);
  });

  it("becomes an observation with params, ranked after hard-day pairs", () => {
    const lr = longRunDominance([10, 5, 4], true);
    const out = weekObservations({ loggedDays: 5, hardDayPairs: 1, longRunDominance: lr, acuteChronic: 1.6 });
    expect(out.map((o) => o.rule)).toEqual(["LOAD_SPIKE", "HARD_DAYS_BACK_TO_BACK", "LONG_RUN_DOMINATES"]);
    expect(out[2]).toEqual({ rule: "LONG_RUN_DOMINATES", messageKey: "weekObs.LONG_RUN_DOMINATES", params: { pct: 53, longestKm: "10", totalKm: "19" } });
  });
});

describe("hard-day intake observations", () => {
  const summary = { loggedDays: 5, avgKcal: 2000, avgTargetKcal: null };
  const runs = { km: 0, prevKm: null, runDays: 0 };
  const base = { hardDays: 4, easyDays: 9, hardAvgKcal: 2500, easyAvgKcal: 2200 };
  it("adds HARD_DAYS_MORE / HARD_DAYS_LESS with absolute kcal", () => {
    const more = nutritionWeekObservations({ summary, runs, dayTypeIntake: { ...base, diffKcal: 300 } });
    expect(more.map((o) => o.rule)).toEqual(["HARD_DAYS_MORE"]);
    expect(more[0]?.params).toEqual({ kcal: 300, hardDays: 4, easyDays: 9 });
    const less = nutritionWeekObservations({ summary, runs, dayTypeIntake: { ...base, diffKcal: -250 } });
    expect(less.map((o) => o.rule)).toEqual(["HARD_DAYS_LESS"]);
    expect(less[0]?.params.kcal).toBe(250);
  });
  it("is absent without a pattern", () => {
    expect(nutritionWeekObservations({ summary, runs, dayTypeIntake: null })).toEqual([]);
  });
});

describe("sleepBelowBaseline", () => {
  const today = "2026-12-06";
  // week = 2026-11-30..2026-12-06; baseline = the 28 days before it (2026-11-02..2026-11-29)
  const nightsFor = (days: string[], hours: number) => days.map((day) => ({ day, sleepHours: hours }));
  const baseDays = (n: number) => Array.from({ length: n }, (_, i) => `2026-11-${String(29 - i).padStart(2, "0")}`);
  const weekDays = (n: number) => Array.from({ length: n }, (_, i) => `2026-12-${String(6 - i).padStart(2, "0")}`);

  it("fires when the week is 45+ minutes below the usual and reports rounded numbers", () => {
    const r = sleepBelowBaseline([...nightsFor(baseDays(20), 7.5), ...nightsFor(weekDays(5), 6.5)], today);
    expect(r).toEqual({ avgHours: 6.5, usualHours: 7.5, diffMin: 60 });
  });

  it("uses the threshold as an inclusive edge", () => {
    expect(R.sleepShortMin).toBe(45);
    expect(sleepBelowBaseline([...nightsFor(baseDays(20), 7.5), ...nightsFor(weekDays(5), 6.75)], today)?.diffMin).toBe(45);
    expect(sleepBelowBaseline([...nightsFor(baseDays(20), 7.5), ...nightsFor(weekDays(5), 6.8)], today)).toBeNull();
  });

  it("is silent with fewer than 4 nights this week", () => {
    expect(sleepBelowBaseline([...nightsFor(baseDays(20), 8), ...nightsFor(weekDays(3), 5)], today)).toBeNull();
    expect(sleepBelowBaseline([...nightsFor(baseDays(20), 8), ...nightsFor(weekDays(4), 5)], today)).not.toBeNull();
  });

  it("is silent without a baseline of 14 nights", () => {
    expect(sleepBelowBaseline([...nightsFor(baseDays(13), 8), ...nightsFor(weekDays(7), 5)], today)).toBeNull();
    expect(sleepBelowBaseline([...nightsFor(baseDays(14), 8), ...nightsFor(weekDays(7), 5)], today)).not.toBeNull();
  });

  it("is silent when sleep is the same or higher, and ignores missing or invalid values and old nights", () => {
    expect(sleepBelowBaseline([...nightsFor(baseDays(20), 7), ...nightsFor(weekDays(5), 8)], today)).toBeNull();
    const noisy = [
      ...nightsFor(baseDays(20), 8),
      ...nightsFor(weekDays(4), 6),
      { day: "2026-12-02", sleepHours: null },
      { day: "2026-12-01", sleepHours: Number.NaN },
      ...nightsFor(["2026-10-01", "2026-10-02", "2026-10-03"], 3),
    ];
    expect(sleepBelowBaseline(noisy, today)).toEqual({ avgHours: 6, usualHours: 8, diffMin: 120 });
  });

  it("appears as SLEEP_SHORT in trendsObservations, states the fact and keeps the rule order", () => {
    const days = [...nightsFor(baseDays(20), 7.5), ...nightsFor(weekDays(5), 6.5)];
    const found = trendsObservations({ days, runs: [], today });
    expect(found.map((o) => o.rule)).toEqual(["SLEEP_SHORT"]);
    expect(found[0]?.messageKey).toBe("weekObs.SLEEP_SHORT");
    expect(R.sleepMinNights).toBe(4);
  });
});

describe("loadChangeVsPrev", () => {
  it("reports the signed rounded change at or above the threshold", () => {
    expect(R.loadChange).toBe(0.25);
    expect(loadChangeVsPrev(1250, 1000)).toEqual({ pct: 25 });
    expect(loadChangeVsPrev(750, 1000)).toEqual({ pct: -25 });
    expect(loadChangeVsPrev(1240, 1000)).toBeNull();
  });

  it("is silent for missing, invalid or tiny previous load", () => {
    expect(loadChangeVsPrev(null, 1000)).toBeNull();
    expect(loadChangeVsPrev(500, null)).toBeNull();
    expect(loadChangeVsPrev(Number.NaN, 1000)).toBeNull();
    expect(loadChangeVsPrev(500, R.minPrevLoad - 1)).toBeNull();
    expect(loadChangeVsPrev(0, 1000)).toEqual({ pct: -100 });
  });
});

describe("sleepChangeVsPrev", () => {
  const today = "2026-12-06";
  const cur = (n: number, h: number) => Array.from({ length: n }, (_, i) => ({ day: addDays(today, -i), sleepHours: h }));
  const prev = (n: number, h: number) => Array.from({ length: n }, (_, i) => ({ day: addDays(today, -7 - i), sleepHours: h }));

  it("returns the signed difference with rounded averages", () => {
    expect(sleepChangeVsPrev([...cur(5, 7.5), ...prev(5, 7)], today)).toEqual({ avgHours: 7.5, prevHours: 7, diffMin: 30 });
    expect(sleepChangeVsPrev([...cur(5, 6.5), ...prev(5, 7.5)], today)?.diffMin).toBe(-60);
  });

  it("is silent below the threshold or with thin data in either week", () => {
    expect(sleepChangeVsPrev([...cur(5, 7.4), ...prev(5, 7)], today)).toBeNull();
    expect(sleepChangeVsPrev([...cur(3, 9), ...prev(5, 7)], today)).toBeNull();
    expect(sleepChangeVsPrev([...cur(5, 9), ...prev(3, 7)], today)).toBeNull();
    expect(sleepChangeVsPrev([], today)).toBeNull();
  });

  it("ignores invalid values and nights outside both weeks", () => {
    const noisy = [...cur(4, 6), ...prev(4, 8), { day: addDays(today, -1), sleepHours: Number.NaN }, { day: addDays(today, -20), sleepHours: 2 }];
    expect(sleepChangeVsPrev(noisy, today)?.diffMin).toBe(-120);
  });
});

describe("week-on-week change observations", () => {
  const base = { loggedDays: 5 };

  it("adds load and sleep lines with absolute params", () => {
    const found = weekObservations({ ...base, loadChange: { pct: -30 }, sleepChange: { avgHours: 7.5, prevHours: 7, diffMin: 30 } });
    expect(found.map((o) => o.rule)).toEqual(["LOAD_DOWN", "SLEEP_UP"]);
    expect(found[0]?.params).toEqual({ pct: 30 });
    expect(found[1]?.params).toEqual({ avgHours: "7,5", prevHours: "7", diffMin: 30 });
  });

  it("does not repeat a shorter week when SLEEP_SHORT already fires", () => {
    const found = weekObservations({
      ...base,
      sleepShort: { avgHours: 6, usualHours: 7.5, diffMin: 90 },
      sleepChange: { avgHours: 6, prevHours: 7, diffMin: -60 },
    });
    expect(found.map((o) => o.rule)).toEqual(["SLEEP_SHORT"]);
  });

  it("does not repeat a kilometre change in the same direction as a load line", () => {
    const up = weekObservations({ ...base, volume: { km: 40, prevKm: 20 }, loadChange: { pct: 60 } });
    expect(up.map((o) => o.rule)).toEqual(["VOLUME_UP"]);
    const mixed = weekObservations({ ...base, volume: { km: 40, prevKm: 20 }, loadChange: { pct: -40 } });
    expect(mixed.map((o) => o.rule)).toEqual(["VOLUME_UP", "LOAD_DOWN"]);
  });

  it("stays silent on thin data and keeps the cap of 3", () => {
    expect(weekObservations({ loggedDays: 1, loadChange: { pct: 50 } })).toEqual([]);
    const many = weekObservations({
      ...base,
      acuteChronic: 1.8,
      volume: { km: 40, prevKm: 20 },
      loadChange: { pct: -40 },
      sleepChange: { avgHours: 8, prevHours: 7, diffMin: 60 },
    });
    expect(many).toHaveLength(3);
  });

  it("trendsObservations compares the last 7 days with the 7 before", () => {
    const today = "2026-12-06";
    const run = (date: string, km: number) => ({ date, distanceKm: km, durationS: km * 360 });
    const runs = [run("2026-12-01", 10), run("2026-12-03", 10), run("2026-12-05", 10), run("2026-11-26", 5), run("2026-11-28", 5)];
    const found = trendsObservations({ days: [], runs, today });
    expect(found.map((o) => o.rule)).toContain("VOLUME_UP"); // same-direction load line is folded into the km note
    expect(found.map((o) => o.rule)).not.toContain("LOAD_UP");
  });
});

describe("longRunJump (#2186)", () => {
  // Week: 2026-12-10 … 12-16; the 28 days before: 2026-11-12 … 12-09.
  const today = "2026-12-16";
  const r = (date: string, distanceKm: number) => ({ date, distanceKm });
  const history = [r("2026-11-15", 12), r("2026-11-22", 16), r("2026-11-29", 18), r("2026-12-06", 14)];

  it("+30 % over the longest of the 4 weeks before fires, with both distances and the percentage", () => {
    expect(longRunJump([...history, r("2026-12-14", 23.4)], today)).toEqual({ longestKm: 23.4, prevLongestKm: 18, pct: 30, longerRaceLeftOut: false });
  });

  it("+24 % stays silent; exactly +25 % fires", () => {
    expect(longRunJump([...history, r("2026-12-14", 22.3)], today)).toBeNull(); // +23.9 %
    expect(longRunJump([...history, r("2026-12-14", 22.5)], today)?.pct).toBe(25);
  });

  it("thin history (fewer than 3 runs in the 28 days before) stays silent", () => {
    expect(longRunJump([r("2026-11-29", 10), r("2026-12-06", 10), r("2026-12-14", 20)], today)).toBeNull();
  });

  it("tiny distances never fire, however big the percentage", () => {
    const short = [r("2026-11-20", 2), r("2026-11-27", 3), r("2026-12-04", 2.5)];
    expect(longRunJump([...short, r("2026-12-14", 5.9)], today)).toBeNull(); // +97 % but only 2.9 km
    expect(longRunJump([...short, r("2026-12-14", 6)], today)).toMatchObject({ pct: 100 });
  });

  it("a race is not a training jump: race days are left out on both sides", () => {
    const runs = [...history, r("2026-12-13", 42.2), r("2026-12-11", 10)];
    expect(longRunJump(runs, today)).not.toBeNull();
    expect(longRunJump(runs, today, ["2026-12-13"])).toBeNull();
    // an old race does not raise the bar either
    expect(longRunJump([...history, r("2026-11-16", 21.1), r("2026-12-14", 24)], today, ["2026-11-16"])).toMatchObject({ prevLongestKm: 18 });
  });

  it("a race of the 4 weeks before at least as long as this week's run: no note", () => {
    const short = [r("2026-11-15", 10), r("2026-11-22", 12), r("2026-12-06", 11)];
    const race = r("2026-11-29", 21.1);
    expect(longRunJump([...short, race, r("2026-12-14", 18)], today, [race.date])).toBeNull();
    expect(longRunJump([...short, race, r("2026-12-14", 21.1)], today, [race.date])).toBeNull();
    // a race before the 28 days does not count
    expect(longRunJump([...short, r("2026-11-08", 21.1), r("2026-12-14", 18)], today, ["2026-11-08"])).toMatchObject({ prevLongestKm: 12, longerRaceLeftOut: false });
  });

  it("a race shorter than this week's run: the note says races were left out only when one was longer than the training runs", () => {
    const short = [r("2026-11-15", 10), r("2026-11-22", 12), r("2026-12-06", 11)];
    expect(longRunJump([...short, r("2026-11-29", 15), r("2026-12-14", 18)], today, ["2026-11-29"])).toMatchObject({ prevLongestKm: 12, pct: 50, longerRaceLeftOut: true });
    expect(longRunJump([...short, r("2026-11-29", 5), r("2026-12-14", 18)], today, ["2026-11-29"])).toMatchObject({ longerRaceLeftOut: false });
    // a longer race this week: "longest run of the last 7 days" would be wrong too
    expect(longRunJump([...short, r("2026-12-12", 18), r("2026-12-15", 21.1)], today, ["2026-12-15"])).toMatchObject({ longestKm: 18, longerRaceLeftOut: true });
    expect(longRunJump([...short, r("2026-12-14", 18)], today)).toMatchObject({ pct: 50, longerRaceLeftOut: false });
  });

  it("days outside the windows and invalid distances are ignored", () => {
    expect(longRunJump([...history, r("2026-11-01", 30), r("2026-12-14", 23.4), r("2026-12-15", Number.NaN)], today)).toMatchObject({ prevLongestKm: 18 });
    expect(longRunJump(history, today)).toBeNull(); // no run this week
  });

  it("weekly note: LONG_RUN_JUMP ranked right after LONG_RUN_DOMINATES, text without a counted noun", () => {
    const out = weekObservations({
      ...base,
      longRunDominance: { sharePct: 60, longestKm: 24, totalKm: 40 },
      longRunJump: { longestKm: 24, prevLongestKm: 18, pct: 33, longerRaceLeftOut: false },
      volume: { km: 40, prevKm: 25 },
    });
    expect(out.map((o) => o.rule)).toEqual(["LONG_RUN_DOMINATES", "LONG_RUN_JUMP", "VOLUME_UP"]);
    expect(out[1]).toEqual({ rule: "LONG_RUN_JUMP", messageKey: "weekObs.LONG_RUN_JUMP", params: { pct: 33, longestKm: "24", prevKm: "18" } });
    expect(R.longRunJumpPct).toBe(0.25);
    expect(observationTextKey(out[1]!)).toBe("LONG_RUN_JUMP");
    const withRace = weekObservations({ ...base, longRunJump: { longestKm: 24, prevLongestKm: 18, pct: 33, longerRaceLeftOut: true } });
    expect(withRace.map(observationTextKey)).toContain("LONG_RUN_JUMP_TRAINING");
  });

  it("trendsObservations uses single runs (not day totals) and passes race dates through", () => {
    const run = (date: string, distanceKm: number) => ({ date, distanceKm, durationS: distanceKm * 360 });
    const runs = [...history.map((h) => run(h.date, h.distanceKm)), run("2026-12-10", 8), run("2026-12-12", 8), run("2026-12-14", 24)];
    const singleRuns = runs.map(({ date, distanceKm }) => ({ date, distanceKm }));
    expect(trendsObservations({ days: [], runs, today, singleRuns }).map((o) => o.rule)).toContain("LONG_RUN_JUMP");
    expect(trendsObservations({ days: [], runs, today, singleRuns, raceDates: ["2026-12-14"] }).map((o) => o.rule)).not.toContain("LONG_RUN_JUMP");
    // without per-run data the note stays silent (day totals could merge two runs)
    expect(trendsObservations({ days: [], runs, today }).map((o) => o.rule)).not.toContain("LONG_RUN_JUMP");
  });

  it("two runs on one day are not one long run (review on #2186)", () => {
    const run = (date: string, distanceKm: number) => ({ date, distanceKm, durationS: distanceKm * 360 });
    // day total 24 km on 14 Dec, but it was 12 km in the morning + 12 km in the evening
    const dayTotals = [...history.map((h) => run(h.date, h.distanceKm)), run("2026-12-10", 8), run("2026-12-12", 8), run("2026-12-14", 24)];
    const singleRuns = [...history, r("2026-12-10", 8), r("2026-12-12", 8), r("2026-12-14", 12), r("2026-12-14", 12)];
    expect(trendsObservations({ days: [], runs: dayTotals, today, singleRuns }).map((o) => o.rule)).not.toContain("LONG_RUN_JUMP");
    expect(longRunJump(singleRuns, today)).toBeNull();
  });
});
