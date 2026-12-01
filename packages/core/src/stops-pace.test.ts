import { describe, expect, it } from "vitest";
import { stopsPace } from "./stops-pace";

const base = { distanceKm: 10, goalSeconds: 3000, stops: 4, stopSeconds: 15 };

describe("stopsPace", () => {
  it("subtracts total stop time from the goal before computing pace", () => {
    const r = stopsPace(base)!;
    expect(r.totalStopSeconds).toBe(60);
    expect(r.movingPaceSPerKm).toBeCloseTo(294, 6);
    expect(r.goalPaceSPerKm).toBe(300);
    expect(r.extraSecondsPerKm).toBe(6);
  });

  it("no stops: moving pace equals goal pace", () => {
    const r = stopsPace({ ...base, stops: 0 })!;
    expect(r.movingPaceSPerKm).toBe(300);
    expect(r.extraSecondsPerKm).toBe(0);
  });

  it("moving time plus stops equals the goal", () => {
    const r = stopsPace({ distanceKm: 42.195, goalSeconds: 14400, stops: 12, stopSeconds: 20 })!;
    expect(r.movingPaceSPerKm * 42.195 + r.totalStopSeconds).toBeCloseTo(14400, 6);
  });

  it("returns null when stops eat the whole goal or input is invalid", () => {
    expect(stopsPace({ ...base, stops: 100, stopSeconds: 30 })).toBeNull();
    expect(stopsPace({ ...base, distanceKm: 0 })).toBeNull();
    expect(stopsPace({ ...base, goalSeconds: -1 })).toBeNull();
    expect(stopsPace({ ...base, stops: 1.5 })).toBeNull();
    expect(stopsPace({ ...base, stops: 201 })).toBeNull();
    expect(stopsPace({ ...base, stopSeconds: NaN })).toBeNull();
    expect(stopsPace({ ...base, stopSeconds: 1801 })).toBeNull();
  });
});
