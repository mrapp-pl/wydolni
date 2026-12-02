import { describe, expect, it } from "vitest";
import { comparePaceBands } from "./calculators";

describe("comparePaceBands", () => {
  it("compares 1:45 and 1:50 over a half marathon", () => {
    const c = comparePaceBands({ distanceKm: 21.0975, goalSecondsA: 6300, goalSecondsB: 6600 });
    expect(c).not.toBeNull();
    expect(c!.finishDiffSeconds).toBe(300);
    expect(c!.equal).toBe(false);
    const last = c!.rows[c!.rows.length - 1]!;
    expect(last.diffSeconds).toBe(300);
    // gaps grow monotonically and segment gaps add up to the finish gap (within rounding of each point)
    c!.rows.forEach((r, i) => i > 0 && expect(r.diffSeconds).toBeGreaterThanOrEqual(c!.rows[i - 1]!.diffSeconds - 1));
    expect(c!.rows.reduce((s, r) => s + r.segmentDiffSeconds, 0)).toBe(300);
    expect(c!.rows.some((r) => r.isHalf)).toBe(true);
  });

  it("equal times give zero gaps", () => {
    const c = comparePaceBands({ distanceKm: 10, goalSecondsA: 3000, goalSecondsB: 3000 })!;
    expect(c.equal).toBe(true);
    expect(c.rows.every((r) => r.diffSeconds === 0 && r.segmentDiffSeconds === 0 && r.segmentPaceDiffSecPerKm === 0)).toBe(true);
  });

  it("negative gap when B is faster; handles marathons over 6 h", () => {
    const c = comparePaceBands({ distanceKm: 42.195, goalSecondsA: 6.5 * 3600, goalSecondsB: 6 * 3600 })!;
    expect(c.finishA).toBe(23400);
    expect(c.finishDiffSeconds).toBe(-1800);
  });

  it("returns null for bad input", () => {
    expect(comparePaceBands({ distanceKm: 10, goalSecondsA: 0, goalSecondsB: 3000 })).toBeNull();
    expect(comparePaceBands({ distanceKm: 2, goalSecondsA: 600, goalSecondsB: 700 })).toBeNull();
    expect(comparePaceBands({ distanceKm: 10, goalSecondsA: NaN, goalSecondsB: 700 })).toBeNull();
  });
});

describe("comparePaceBands with a split step", () => {
  it("uses the same finer step for both goals", () => {
    const c = comparePaceBands({ distanceKm: 5, goalSecondsA: 1500, goalSecondsB: 1600, stepKm: 1 })!;
    expect(c.rows.map((r) => r.distanceKm)).toEqual([1, 2, 2.5, 3, 4, 5]);
    expect(c.finishDiffSeconds).toBe(100);
  });
});
