import { describe, expect, it } from "vitest";
import { runWalkPace, runWalkTime, RUN_WALK_DISTANCES_KM } from "./run-walk-pace";

const base = { runPaceSPerKm: 360, walkPaceSPerKm: 720, runS: 60, walkS: 60 };

describe("runWalkPace", () => {
  it("equal segments: average pace is the harmonic mean of the paces", () => {
    const r = runWalkPace(base)!;
    // 60 s po 360 s/km = 166,67 m; 60 s po 720 s/km = 83,33 m; cykl 250 m w 120 s → 480 s/km
    expect(r.averagePaceSPerKm).toBeCloseTo(480, 6);
    expect(r.cycleM).toBe(250);
    expect(r.runSharePct).toBe(50);
    expect(r.speedKmh).toBe(7.5);
  });

  it("same pace for run and walk gives that pace", () => {
    expect(runWalkPace({ ...base, walkPaceSPerKm: 360 })!.averagePaceSPerKm).toBeCloseTo(360, 6);
  });

  it("average pace lies between run and walk pace", () => {
    const r = runWalkPace({ ...base, runS: 120, walkS: 30 })!;
    expect(r.averagePaceSPerKm).toBeGreaterThan(360);
    expect(r.averagePaceSPerKm).toBeLessThan(720);
  });

  it("rejects out-of-range and non-finite input", () => {
    expect(runWalkPace({ ...base, runPaceSPerKm: 0 })).toBeNull();
    expect(runWalkPace({ ...base, walkS: 4 })).toBeNull();
    expect(runWalkPace({ ...base, runS: 3601 })).toBeNull();
    expect(runWalkPace({ ...base, walkPaceSPerKm: NaN })).toBeNull();
  });
});

describe("runWalkTime", () => {
  it("whole number of cycles equals cycles × cycle time", () => {
    expect(runWalkTime(base, 2.5)).toBeCloseTo(10 * 120, 6); // 2,5 km = 10 cykli po 250 m
  });

  it("partial last cycle ending during the run segment", () => {
    // 2,5 km + 100 m: 100 m biegu po 360 s/km = 36 s
    expect(runWalkTime(base, 2.6)).toBeCloseTo(1200 + 36, 6);
  });

  it("partial last cycle ending during the walk segment", () => {
    // 200 m: 166,67 m biegu (60 s) + 33,33 m marszu po 720 s/km = 24 s
    expect(runWalkTime(base, 2.7)).toBeCloseTo(1200 + 60 + 24, 6);
  });

  it("is monotonic in distance and consistent with the average pace over whole cycles", () => {
    let prev = 0;
    for (const d of RUN_WALK_DISTANCES_KM) {
      const t = runWalkTime(base, d)!;
      expect(t).toBeGreaterThan(prev);
      prev = t;
    }
    const avg = runWalkPace(base)!.averagePaceSPerKm;
    expect(runWalkTime(base, 5)! / 5).toBeCloseTo(avg, 6);
  });

  it("returns null for bad distance or input", () => {
    expect(runWalkTime(base, 0)).toBeNull();
    expect(runWalkTime(base, NaN)).toBeNull();
    expect(runWalkTime({ ...base, runS: 1 }, 5)).toBeNull();
  });
});
