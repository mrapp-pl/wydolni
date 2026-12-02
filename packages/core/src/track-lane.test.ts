import { describe, expect, it } from "vitest";
import { trackLane } from "./track-lane";

describe("trackLane", () => {
  it("lane 1 is the reference 400 m with no extra distance", () => {
    expect(trackLane(1, 5, 300)).toEqual({ extraPerLapM: 0, extraTotalM: 0, extraSeconds: 0, lapM: 400 });
  });

  it("lane 2 adds 2*pi*1.22 = 7.7 m per lap", () => {
    const r = trackLane(2, 1, 300)!;
    expect(r.extraPerLapM).toBe(7.7);
    expect(r.lapM).toBe(407.7);
  });

  it("lane 8 adds 7 lane widths per lap: 53.7 m", () => {
    expect(trackLane(8, 1, 300)!.extraPerLapM).toBe(53.7);
  });

  it("totals scale with laps and cost time at the pace", () => {
    // lane 3, 25 laps: 15.33 m * 25 = 383.26 m; at 5:00/km that is 115 s
    const r = trackLane(3, 25, 300)!;
    expect(r.extraTotalM).toBe(383.3);
    expect(r.extraSeconds).toBe(115);
  });

  it("rejects out-of-range, fractional and non-finite input", () => {
    expect(trackLane(0, 1, 300)).toBeNull();
    expect(trackLane(9, 1, 300)).toBeNull();
    expect(trackLane(2.5, 1, 300)).toBeNull();
    expect(trackLane(2, 0, 300)).toBeNull();
    expect(trackLane(2, 101, 300)).toBeNull();
    expect(trackLane(2, 1, 100)).toBeNull();
    expect(trackLane(NaN, 1, 300)).toBeNull();
    expect(trackLane(2, 1, Infinity)).toBeNull();
  });
});
