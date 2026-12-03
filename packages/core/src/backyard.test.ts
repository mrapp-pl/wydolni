import { describe, expect, it } from "vitest";
import { backyardPlan, isBackyardIssue } from "./backyard";

describe("backyardPlan", () => {
  it("6.7 km in 50:00 -> pace 7:28, 10:00 rest, 24 loops = 160.8 km", () => {
    const p = backyardPlan({ loopKm: 6.7, loopSeconds: 3000, loops: 24 });
    expect(isBackyardIssue(p)).toBe(false);
    if (isBackyardIssue(p)) return;
    expect(p.paceSPerKm).toBe(448);
    expect(p.restSeconds).toBe(600);
    expect(p.fits).toBe(true);
    expect(p.totalKm).toBe(160.8);
    expect(p.lastFinishSeconds).toBe(23 * 3600 + 3000);
  });
  it("loop time of exactly an hour leaves no rest and does not fit", () => {
    const p = backyardPlan({ loopKm: 6.7, loopSeconds: 3600, loops: 1 });
    expect(p).toMatchObject({ restSeconds: 0, fits: false });
  });
  it("loop longer than an hour gives negative rest", () => {
    expect(backyardPlan({ loopKm: 6.7, loopSeconds: 3700, loops: 2 })).toMatchObject({ restSeconds: -100, fits: false });
  });
  it("rejects bad input with a reason", () => {
    expect(backyardPlan({ loopKm: 0, loopSeconds: 3000, loops: 1 })).toEqual({ issue: "loop_km" });
    expect(backyardPlan({ loopKm: 11, loopSeconds: 3000, loops: 1 })).toEqual({ issue: "loop_km" });
    expect(backyardPlan({ loopKm: 6.7, loopSeconds: 0, loops: 1 })).toEqual({ issue: "loop_time" });
    expect(backyardPlan({ loopKm: 6.7, loopSeconds: NaN, loops: 1 })).toEqual({ issue: "loop_time" });
    expect(backyardPlan({ loopKm: 6.7, loopSeconds: 3000, loops: 0 })).toEqual({ issue: "loops" });
    expect(backyardPlan({ loopKm: 6.7, loopSeconds: 3000, loops: 101 })).toEqual({ issue: "loops" });
    expect(backyardPlan({ loopKm: 6.7, loopSeconds: 3000, loops: 2.5 })).toEqual({ issue: "loops" });
  });
});
