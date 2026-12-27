import { describe, expect, it } from "vitest";
import { activityClimbPerKm, averageClimbPerKm, climbPerKm, climbTotal, climbVsUsual, HILLY_MIN_CLIMB_PER_KM, isHilly, type ClimbHistoryRow } from "./climb";

const row = (km: number | null, gain: number | null, sport = "run") => ({ sport, distance_m: km === null ? null : km * 1000, elevation_gain_m: gain });

describe("climbPerKm", () => {
  it("gives whole metres of climb per kilometre", () => {
    expect(climbPerKm(300, 5000)).toBe(60);
    expect(climbPerKm(300, 30_000)).toBe(10);
    expect(climbPerKm(125, 10_000)).toBe(13);
    expect(climbPerKm(144.6, 10_000)).toBe(14); // 14.46: rounded once, not through 14.5
    expect(climbPerKm(0, 8000)).toBe(0);
  });

  it("is null without gain or distance, under 1 km and for impossible input", () => {
    expect(climbPerKm(null, 5000)).toBeNull();
    expect(climbPerKm(undefined, 5000)).toBeNull();
    expect(climbPerKm(50, null)).toBeNull();
    expect(climbPerKm(50, 0)).toBeNull();
    expect(climbPerKm(50, 999)).toBeNull();
    expect(climbPerKm(50, 1000)).toBe(50);
    expect(climbPerKm(Number.NaN, 5000)).toBeNull();
    expect(climbPerKm(50, Number.NaN)).toBeNull();
    expect(climbPerKm(50, Number.POSITIVE_INFINITY)).toBeNull();
    expect(climbPerKm(-5, 5000)).toBeNull();
    expect(climbPerKm(6000, 5000)).toBeNull();
  });
});

describe("activityClimbPerKm and isHilly", () => {
  it("treats a treadmill and a recorded 0 m as unknown, not as flat", () => {
    expect(activityClimbPerKm(row(10, 120))).toBe(12);
    expect(activityClimbPerKm(row(10, 120, "treadmill"))).toBeNull();
    expect(activityClimbPerKm(row(10, 0))).toBeNull();
    expect(activityClimbPerKm({})).toBeNull();
  });

  it("is hilly from the threshold up, by the same rounded number the user sees", () => {
    expect(HILLY_MIN_CLIMB_PER_KM).toBe(15);
    expect(isHilly(row(10, 150))).toBe(true);
    expect(isHilly(row(10, 145))).toBe(true);
    expect(isHilly(row(10, 144))).toBe(false);
    expect(isHilly(row(10, null))).toBe(false);
    expect(isHilly(row(null, 300))).toBe(false);
    expect(isHilly(row(10, 300, "treadmill"))).toBe(false);
  });
});

describe("averageClimbPerKm", () => {
  it("weighs by distance and ignores rows without height data", () => {
    expect(averageClimbPerKm([row(5, 200), row(20, 100), row(25, 200), row(30, null), row(30, 0)])).toBe(10); // 500 m / 50 km
  });
  it("needs three activities with height data", () => {
    expect(averageClimbPerKm([row(10, 100), row(10, 100), row(10, null)])).toBeNull();
    expect(averageClimbPerKm([row(10, 100)], 1)).toBe(10);
    expect(averageClimbPerKm([], 0)).toBeNull();
  });
});

describe("climbTotal", () => {
  it("sums the known climb", () => {
    expect(climbTotal([row(10, 120.4), row(8, 80.3, "ride")])).toEqual({ gainM: 201, partial: false });
  });
  it("is partial when an outdoor distance has no height data", () => {
    expect(climbTotal([row(10, 120), row(8, null)])).toEqual({ gainM: 120, partial: true });
    expect(climbTotal([row(10, 120), row(8, 0)])).toEqual({ gainM: 120, partial: true });
  });
  it("does not expect height from a treadmill, the gym or a very short entry", () => {
    expect(climbTotal([row(10, 120), row(8, null, "treadmill"), row(null, null, "strength"), row(0.4, null)])).toEqual({ gainM: 120, partial: false });
  });
  it("is null when nothing has height data", () => {
    expect(climbTotal([row(10, null), row(8, 0)])).toBeNull();
    expect(climbTotal([])).toBeNull();
  });
});

describe("climbVsUsual", () => {
  const run = (id: string, date: string, km: number, gain: number | null, extra: Partial<ClimbHistoryRow> = {}): ClimbHistoryRow => ({ id, sport: "run", source: "fit", local_date: date, distance_m: km * 1000, elevation_gain_m: gain, ...extra });
  const usual = [6, 5, 7, 6, 6].map((perKm, i) => run(`u${i}`, `2026-11-0${i + 1}`, 10, perKm * 10));
  const today = run("x", "2026-12-01", 10, 120);

  it("names the usual value when the run is clearly hillier or flatter", () => {
    expect(climbVsUsual(today, usual)).toEqual({ perKm: 12, usualPerKm: 6, runs: 5 });
    const hills = usual.map((r) => ({ ...r, elevation_gain_m: 300 }));
    expect(climbVsUsual({ ...today, elevation_gain_m: 150 }, hills)).toEqual({ perKm: 15, usualPerKm: 30, runs: 5 });
  });

  it("is silent for ordinary runs and for a big ratio of tiny numbers", () => {
    expect(climbVsUsual({ ...today, elevation_gain_m: 80 }, usual)).toBeNull();
    const hills = usual.map((r) => ({ ...r, elevation_gain_m: 200 }));
    expect(climbVsUsual({ ...today, elevation_gain_m: 290 }, hills)).toBeNull(); // 1.45x
    expect(climbVsUsual({ ...today, elevation_gain_m: 300 }, hills)).not.toBeNull(); // 1.5x
    const flat = usual.map((r) => ({ ...r, elevation_gain_m: 10 }));
    expect(climbVsUsual({ ...today, elevation_gain_m: 30 }, flat)).toBeNull();
  });

  it("counts only similar length, the last 12 weeks, runs with height data and not the run itself", () => {
    const four = usual.slice(0, 4);
    expect(climbVsUsual(today, [...four, today])).toBeNull();
    expect(climbVsUsual(today, [...four, run("long", "2026-11-10", 12.6, 60)])).toBeNull();
    expect(climbVsUsual(today, [...four, run("edge", "2026-11-10", 12.5, 75)])?.runs).toBe(5);
    expect(climbVsUsual(today, [...four, run("old", "2026-09-07", 10, 60)])).toBeNull();
    expect(climbVsUsual(today, [...four, run("oldEdge", "2026-09-08", 10, 60)])?.runs).toBe(5);
    expect(climbVsUsual(today, [...four, run("later", "2026-12-02", 10, 60)])).toBeNull();
    expect(climbVsUsual(today, [...four, run("noHeight", "2026-11-10", 10, 0)])).toBeNull();
    expect(climbVsUsual(today, [...four, run("mill", "2026-11-10", 10, 60, { sport: "treadmill" })])).toBeNull();
  });

  it("leaves Strava rows out on both sides", () => {
    expect(climbVsUsual({ ...today, source: "strava" }, usual)).toBeNull();
    expect(climbVsUsual(today, usual.map((r) => ({ ...r, source: "strava" })))).toBeNull();
  });
});
