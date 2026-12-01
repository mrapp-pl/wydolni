import { describe, expect, it } from "vitest";
import { BACKYARD_LOOP_KM, loopLaps } from "./loop-laps";

describe("loopLaps", () => {
  it("10 km on a 2.5 km loop is exactly 4 laps", () => {
    const r = loopLaps(2.5, 10)!;
    expect(r.lapsBelow).toBe(4);
    expect(r.lapsToReach).toBe(4);
    expect(r.overshootKm).toBe(0);
    expect(r.distanceToReachKm).toBe(10);
  });
  it("half marathon on a 1.2 km loop: 17 laps fall short, 18 reach it", () => {
    const r = loopLaps(1.2, 21.0975)!;
    expect(r.lapsBelow).toBe(17);
    expect(r.lapsToReach).toBe(18);
    expect(r.distanceBelowKm).toBeCloseTo(20.4, 6);
    expect(r.distanceToReachKm).toBeCloseTo(21.6, 6);
    expect(r.overshootKm).toBeCloseTo(0.5025, 6);
  });
  it("float noise does not add a lap (0.1 km loop, 0.3-multiple target)", () => {
    expect(loopLaps(0.1, 3)!.lapsToReach).toBe(30);
    expect(loopLaps(0.3, 3)!.lapsToReach).toBe(10);
  });
  it("backyard yard: 24 laps is about 161 km", () => {
    const r = loopLaps(BACKYARD_LOOP_KM, 160)!;
    expect(r.lapsToReach).toBe(24);
    expect(r.distanceToReachKm).toBeCloseTo(160.95, 2);
  });
  it("a loop longer than the target gives 0 laps below and 1 to reach", () => {
    const r = loopLaps(8, 5)!;
    expect(r.lapsBelow).toBe(0);
    expect(r.lapsToReach).toBe(1);
  });
  it("returns null out of range or for non-finite input", () => {
    expect(loopLaps(0.09, 10)).toBeNull();
    expect(loopLaps(51, 10)).toBeNull();
    expect(loopLaps(1, 0.9)).toBeNull();
    expect(loopLaps(1, 1001)).toBeNull();
    expect(loopLaps(Number.NaN, 10)).toBeNull();
    expect(loopLaps(1, Number.POSITIVE_INFINITY)).toBeNull();
  });
});
