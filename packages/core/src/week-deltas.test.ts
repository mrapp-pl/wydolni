import { describe, expect, it } from "vitest";
import { type WeekSnapshot, weekDeltas } from "./week-deltas";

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
