import { describe, expect, it } from "vitest";
import { formatPace } from "./time";
import { hillRepeats } from "./hill-repeats";

const base = { gradePercent: 4, repeatMeters: 200, reps: 8, flatPaceSPerKm: 300, jogPaceSPerKm: 420 };

describe("hillRepeats", () => {
  it("0 % keeps the flat pace and gains no height", () => {
    const r = hillRepeats({ ...base, gradePercent: 0 })!;
    expect(r.repPaceSPerKm).toBe(300);
    expect(r.gainPerRepM).toBe(0);
    expect(r.totalGainM).toBe(0);
    expect(r.repSeconds).toBeCloseTo(60, 6);
    expect(r.jogSeconds).toBeCloseTo(84, 6);
    expect(r.totalSeconds).toBeCloseTo(8 * 144, 6);
  });

  it("4 %: slower than flat, ~8 m per 200 m repeat", () => {
    const r = hillRepeats(base)!;
    expect(r.repPaceSPerKm).toBeGreaterThan(300);
    expect(r.gainPerRepM).toBe(8);
    expect(r.totalGainM).toBe(64);
    expect(r.climbKm).toBe(1.6);
    expect(r.totalSeconds).toBeCloseTo(8 * (r.repSeconds + r.jogSeconds), 6);
  });

  it("10 %: slower than at 4 %, ~20 m per repeat, no '4:60'", () => {
    const a = hillRepeats(base)!;
    const r = hillRepeats({ ...base, gradePercent: 10 })!;
    expect(r.repPaceSPerKm).toBeGreaterThan(a.repPaceSPerKm);
    expect(r.gainPerRepM).toBe(20);
    expect(r.totalGainM).toBe(159);
    expect(formatPace(r.repPaceSPerKm)).not.toMatch(/:60$/);
  });

  it("returns null outside the ranges or for non-whole reps", () => {
    expect(hillRepeats({ ...base, gradePercent: -1 })).toBeNull();
    expect(hillRepeats({ ...base, gradePercent: 31 })).toBeNull();
    expect(hillRepeats({ ...base, repeatMeters: 10 })).toBeNull();
    expect(hillRepeats({ ...base, reps: 0 })).toBeNull();
    expect(hillRepeats({ ...base, reps: 2.5 })).toBeNull();
    expect(hillRepeats({ ...base, flatPaceSPerKm: 60 })).toBeNull();
    expect(hillRepeats({ ...base, jogPaceSPerKm: Number.NaN })).toBeNull();
  });
});
