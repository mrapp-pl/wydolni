import { describe, expect, it } from "vitest";
import { addWater, WATER, waterTrainingBonus, waterProgress, waterRange, waterStrip, waterTarget, waterWeekSummary } from "./water";

describe("waterTarget", () => {
  it("33 ml/kg domyślnie, zaokrąglone do 50 ml", () => {
    expect(waterTarget(74)).toBe(2450); // 2442
    expect(waterTarget(74, 35)).toBe(2600); // 2590
    expect(waterTarget(60, 30)).toBe(1800);
  });

  it("bez wagi brak celu; ustawienie poza zakresem przycięte do 20–50 ml/kg", () => {
    expect(waterTarget(null)).toBe(0);
    expect(waterTarget(0)).toBe(0);
    expect(waterTarget(70, 100)).toBe(3500);
    expect(waterTarget(70, 5)).toBe(1400);
    expect(waterTarget(70, Number.NaN)).toBe(waterTarget(70));
  });

  it("zalecany zakres 30–35 ml/kg", () => {
    expect(waterRange(74)).toEqual({ min: 2200, max: 2600 });
  });
});

describe("addWater", () => {
  it("dodaje i odejmuje, nigdy poniżej 0 ani powyżej limitu dnia", () => {
    expect(addWater(0, 250)).toBe(250);
    expect(addWater(250, -500)).toBe(0);
    expect(addWater(WATER.maxDayMl - 100, 500)).toBe(WATER.maxDayMl);
    expect(addWater(Number.NaN, 250)).toBe(250);
  });
});

describe("waterProgress", () => {
  it("szklanki po 250 ml, pozostało, osiągnięty cel", () => {
    expect(waterProgress(1600, 2400)).toEqual({ ml: 1600, target: 2400, ratio: 1600 / 2400, remaining: 800, glasses: 6, reached: false });
    expect(waterProgress(2500, 2400).reached).toBe(true);
    expect(waterProgress(500, 0)).toMatchObject({ ratio: 0, reached: false });
  });
});

describe("waterStrip", () => {
  const base = { endDate: "2026-12-05", targetMl: 2000, trainingDates: ["2026-12-03"] };

  it("returns 7 days oldest first with today last", () => {
    const strip = waterStrip({ ...base, water: [] });
    expect(strip).toHaveLength(7);
    expect(strip[0]?.date).toBe("2026-11-29");
    expect(strip[6]?.date).toBe("2026-12-05");
    expect(strip.filter((d) => d.isToday).map((d) => d.date)).toEqual(["2026-12-05"]);
  });

  it("shows missing days as gaps, not zero", () => {
    const strip = waterStrip({ ...base, water: [{ day: "2026-12-04", ml: 0 }] });
    expect(strip[5]).toMatchObject({ ml: 0, ratio: 0 });
    expect(strip[4]).toMatchObject({ ml: null, ratio: null, reached: false });
  });

  it("computes ratio, target reached and training markers", () => {
    const strip = waterStrip({ ...base, water: [{ day: "2026-12-03", ml: 2500 }, { day: "2026-12-05", ml: 1000 }] });
    expect(strip[4]).toMatchObject({ ratio: 1.25, reached: true, training: true });
    expect(strip[6]).toMatchObject({ ratio: 0.5, reached: false, training: false });
  });

  it("keeps the training top-up of the last day away from the other days", () => {
    const strip = waterStrip({ ...base, endDate: "2026-12-05", targetMl: 2500, otherDaysTargetMl: 2000, water: [{ day: "2026-12-04", ml: 2000 }, { day: "2026-12-05", ml: 2000 }] });
    expect(strip[5]).toMatchObject({ ratio: 1, reached: true });
    expect(strip[6]).toMatchObject({ ratio: 0.8, reached: false });
  });

  it("has no ratio without a target and ignores invalid values", () => {
    const strip = waterStrip({ ...base, targetMl: 0, water: [{ day: "2026-12-05", ml: 800 }, { day: "2026-12-04", ml: Number.NaN }] });
    expect(strip[6]).toMatchObject({ ml: 800, ratio: null });
    expect(strip[5]?.ml).toBeNull();
  });
});

describe("waterWeekSummary", () => {
  const dates = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];
  const rows = (mls: number[]) => mls.map((ml, i) => ({ day: dates[i] as string, ml }));

  it("is hidden under 4 logged days and shown at 4", () => {
    expect(waterWeekSummary({ dates, water: rows([2000, 2000, 2000]), targetMl: 2000 })).toBeNull();
    expect(waterWeekSummary({ dates, water: rows([2000, 2000, 2000, 2000]), targetMl: 2000 })).toMatchObject({ loggedDays: 4, totalDays: 7 });
  });

  it("is null without data and ignores rows outside the week or invalid", () => {
    expect(waterWeekSummary({ dates, water: [], targetMl: 2000 })).toBeNull();
    const outside = [{ day: "2026-11-01", ml: 2000 }, { day: "2026-11-02", ml: 2000 }, { day: dates[0] as string, ml: Number.NaN }, ...rows([1500, 1500, 1500]).slice(1)];
    expect(waterWeekSummary({ dates, water: outside, targetMl: 2000 })).toBeNull();
  });

  it("averages logged days only and counts days that reached the target", () => {
    const s = waterWeekSummary({ dates, water: rows([1000, 2000, 3000, 2000]), targetMl: 2000 });
    expect(s).toMatchObject({ avgMl: 2000, targetMl: 2000, daysReached: 3, longRunBelowMl: null });
  });

  it("with a zero target reports the average only", () => {
    const s = waterWeekSummary({ dates, water: rows([1000, 1000, 1000, 1000]), targetMl: 0, longRunDates: [dates[0] as string] });
    expect(s).toMatchObject({ avgMl: 1000, targetMl: 0, daysReached: 0, longRunBelowMl: null });
  });

  it("compares each day with its own target when training days have a top-up", () => {
    const dayTargets = new Map(dates.map((d, i) => [d, i === 3 ? 2600 : 2000]));
    const s = waterWeekSummary({ dates, water: rows([2000, 2000, 1900, 2500]), targetMl: 2000, dayTargets, longRunDates: [dates[3] as string] });
    expect(s).toMatchObject({ daysReached: 2, targetMl: 2150, longRunBelowMl: 2500 });
  });

  it("adds the long-run note only when those logged days are below the target", () => {
    const below = waterWeekSummary({ dates, water: rows([1500, 2500, 2500, 2500]), targetMl: 2000, longRunDates: [dates[0] as string] });
    expect(below?.longRunBelowMl).toBe(1500);
    const ok = waterWeekSummary({ dates, water: rows([2500, 2500, 2500, 2500]), targetMl: 2000, longRunDates: [dates[0] as string] });
    expect(ok?.longRunBelowMl).toBeNull();
    const unlogged = waterWeekSummary({ dates, water: rows([2500, 2500, 2500, 2500]), targetMl: 2000, longRunDates: [dates[6] as string] });
    expect(unlogged?.longRunBelowMl).toBeNull();
  });
});

describe("waterTrainingBonus", () => {
  it("is zero on rest days and for bad input", () => {
    expect(waterTrainingBonus({ runKm: 0 })).toBe(0);
    expect(waterTrainingBonus({ runKm: Number.NaN, strengthMin: -5 })).toBe(0);
  });

  it("adds nothing for a short easy run", () => {
    expect(waterTrainingBonus({ runKm: 3 })).toBe(0); // 90 ml < 100
  });

  it("scales with distance, rounded to 50 ml", () => {
    expect(waterTrainingBonus({ runKm: 8 })).toBe(250); // 240
    expect(waterTrainingBonus({ runKm: 12 })).toBe(350); // 360
  });

  it("hard days and strength minutes add a little", () => {
    expect(waterTrainingBonus({ runKm: 16, hard: true })).toBe(600); // 580
    expect(waterTrainingBonus({ runKm: 0, strengthMin: 60 })).toBe(300);
  });

  it("is capped at 750 ml", () => {
    expect(waterTrainingBonus({ runKm: 42, hard: true })).toBe(750);
  });
});
