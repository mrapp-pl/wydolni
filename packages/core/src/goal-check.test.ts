import { describe, expect, it } from "vitest";
import { goalCheck } from "./goal-check";
import type { LongRunInput } from "./long-run-readiness";

const TODAY = "2026-12-06";
const run = (over: Partial<LongRunInput> = {}): LongRunInput => ({ date: "2026-11-28", distanceKm: 10, durationS: 3000, sport: "run", ...over });
const two = [run(), run({ date: "2026-12-01", durationS: 3100 })];
const goal = (timeS: number) => ({ distanceKm: 10, timeS });

describe("goalCheck (#1285)", () => {
  it("within reach: goal slower than the fast edge", () => {
    const r = goalCheck(two, goal(3100), TODAY)!;
    expect(r.verdict).toBe("within_reach");
    expect(r.range!.fast).toBeLessThan(r.range!.slow + 1);
    expect(r.basis).toEqual({ date: "2026-11-28", distanceKm: 10, durationS: 3000 });
    expect(r.usedCount).toBe(2);
  });

  it("ambitious: goal up to 5% faster than the fast edge", () => {
    const fast = goalCheck(two, goal(3100), TODAY)!.range!.fast;
    expect(goalCheck(two, goal(Math.round(fast * 0.97)), TODAY)!.verdict).toBe("ambitious");
  });

  it("far off: goal much faster than the fast edge", () => {
    expect(goalCheck(two, goal(2400), TODAY)!.verdict).toBe("far_off");
  });

  it("not enough data: a single usable run, none, or empty list", () => {
    expect(goalCheck([run()], goal(3000), TODAY)).toMatchObject({ verdict: "not_enough_data", range: null, usedCount: 1 });
    expect(goalCheck([], goal(3000), TODAY)!.verdict).toBe("not_enough_data");
  });

  it("excludes Strava rows", () => {
    expect(goalCheck(two.map((r) => ({ ...r, source: "strava" })), goal(3100), TODAY)!.verdict).toBe("not_enough_data");
  });

  it("ignores old runs, too-short runs, too-long runs and non-running sports", () => {
    const junk = [
      run({ date: "2026-09-01" }),
      run({ distanceKm: 2 }),
      run({ distanceKm: 4, durationS: 1200 }),
      run({ distanceKm: 25, durationS: 9000 }),
      run({ sport: "ride" }),
      run({ date: "2026-12-10" }),
    ];
    const r = goalCheck(junk, goal(3000), TODAY)!;
    expect(r.usedCount).toBe(1); // only the 4 km run is usable
  });

  it("skips paused runs and counts them", () => {
    const r = goalCheck([run({ elapsedS: 4000 }), ...two], goal(3100), TODAY)!;
    expect(r.skippedPaused).toBe(1);
    expect(r.usedCount).toBe(2);
  });

  it("uses the fastest prediction as evidence", () => {
    const r = goalCheck([run({ durationS: 3300 }), run({ date: "2026-12-02", durationS: 2900 })], goal(3000), TODAY)!;
    expect(r.basis!.durationS).toBe(2900);
  });

  it("returns null for bad goal, distance out of range or bad date", () => {
    expect(goalCheck(two, goal(0), TODAY)).toBeNull();
    expect(goalCheck(two, { distanceKm: 42.195, timeS: 12000 }, TODAY)).toBeNull();
    expect(goalCheck(two, { distanceKm: 1, timeS: 300 }, TODAY)).toBeNull();
    expect(goalCheck(two, goal(3000), "bad")).toBeNull();
  });
});
