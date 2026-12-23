import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { type WeekSnapshot, trendsWeekDeltas, weekDeltaParams, weekDeltas } from "./week-deltas";

const week = (over: Partial<WeekSnapshot> = {}): WeekSnapshot => ({
  kcalDays: 5,
  avgKcal: 2400,
  runKm: 40,
  sleepNights: 6,
  avgSleepHours: 7.4,
  weightEntries: 4,
  weightTrendKg: 70.2,
  ...over,
});

describe("weekDeltas (#1381)", () => {
  it("returns up to four deltas with absolute and percent forms", () => {
    const d = weekDeltas(week(), week({ avgKcal: 2200, runKm: 32, avgSleepHours: 7.9, weightTrendKg: 70.6 }));
    expect(d.map((x) => x.key)).toEqual(["kcal", "runKm", "sleepHours", "weightKg"]);
    expect(d[0]).toEqual({ key: "kcal", current: 2400, previous: 2200, diff: 200, pct: 9 });
    expect(d[1]).toMatchObject({ diff: 8, pct: 25 });
    expect(d[2]).toMatchObject({ diff: -0.5, pct: null });
    expect(d[3]).toMatchObject({ diff: -0.4, pct: null });
  });
  it("skips a metric when either week has too little data", () => {
    const keys = (c: WeekSnapshot, p: WeekSnapshot) => weekDeltas(c, p).map((x) => x.key);
    expect(keys(week({ kcalDays: 2 }), week())).not.toContain("kcal");
    expect(keys(week(), week({ sleepNights: 1 }))).not.toContain("sleepHours");
    expect(keys(week(), week({ weightEntries: 1 }))).not.toContain("weightKg");
    expect(keys(week(), week({ runKm: 3 }))).not.toContain("runKm");
    expect(keys(week({ avgKcal: null }), week())).not.toContain("kcal");
  });
  it("returns nothing for a missing week or non-finite numbers", () => {
    expect(weekDeltas(week(), null)).toEqual([]);
    expect(weekDeltas(undefined, week())).toEqual([]);
    expect(weekDeltas(week({ runKm: Number.NaN }), week()).map((x) => x.key)).not.toContain("runKm");
  });
  it("never returns -0 for a change that rounds to nothing", () => {
    const d = weekDeltas(week({ avgKcal: 2399.8, avgSleepHours: 7.36 }), week({ avgKcal: 2400, avgSleepHours: 7.4 }));
    expect(d.filter((x) => Object.is(x.diff, -0))).toEqual([]);
  });
});

describe("trendsWeekDeltas (#1381)", () => {
  const today = "2026-12-07";
  const day = (offset: number) => {
    const d = new Date(Date.UTC(2026, 11, 7 + offset));
    return d.toISOString().slice(0, 10);
  };
  const rows = (from: number, kcal: number, sleep: number, kg: number) =>
    Array.from({ length: 7 }, (_, i) => ({ day: day(from + i), intakeKcal: kcal, sleepHours: sleep, weightKg: kg }));

  it("compares the last 7 days with the 7 before", () => {
    const days = [...rows(-13, 2200, 7.9, 70.6), ...rows(-6, 2400, 7.4, 70.2)];
    const runs = [
      { date: day(-10), distanceKm: 32 },
      { date: day(-2), distanceKm: 40 },
    ];
    const d = trendsWeekDeltas({ days, runs, today });
    expect(d.map((x) => x.key)).toEqual(["kcal", "runKm", "sleepHours", "weightKg"]);
    expect(d[0]).toMatchObject({ diff: 200 });
    expect(d[1]).toMatchObject({ diff: 8, pct: 25 });
  });
  it("is empty on thin data", () => {
    expect(trendsWeekDeltas({ days: rows(-6, 2400, 7, 70), runs: [], today })).toEqual([]);
    expect(trendsWeekDeltas({ days: [], runs: [], today })).toEqual([]);
  });
});

describe("weekDeltaParams", () => {
  const f = (n: number, d: number) => n.toFixed(d);
  it("formats sign and optional percent", () => {
    expect(weekDeltaParams({ key: "kcal", current: 2400, previous: 2200, diff: 200, pct: 9 }, f)).toEqual({ value: "2400", delta: "+200", pct: ", +9%" });
    expect(weekDeltaParams({ key: "sleepHours", current: 7.4, previous: 7.9, diff: -0.5, pct: null }, f)).toEqual({ value: "7.4", delta: "−0.5", pct: "" });
    expect(weekDeltaParams({ key: "weightKg", current: 70, previous: 70, diff: 0, pct: null }, f).delta).toBe("0.0");
  });
});

describe("open day", () => {
  it("today's half-logged calories do not lower the average", () => {
    const today = "2026-12-23";
    const days = Array.from({ length: 14 }, (_, i) => ({ day: addDays(today, -i), intakeKcal: i === 0 ? 400 : 2400 }));
    expect(trendsWeekDeltas({ days, runs: [], today }).find((d) => d.key === "kcal")).toMatchObject({ current: 2400, diff: 0 });
  });
});
