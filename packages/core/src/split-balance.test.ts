import { describe, expect, it } from "vitest";
import { splitBalance } from "./split-balance";

describe("splitBalance", () => {
  it("negative split: 10 km, 25:30 then 24:30", () => {
    const r = splitBalance(10, 1530, 1470)!;
    expect(r.kind).toBe("negative");
    expect(r.totalSeconds).toBe(3000);
    expect(r.differenceSeconds).toBe(-60);
    expect(r.differencePercent).toBeCloseTo(-3.9216, 3);
    expect(r.firstPaceSecPerKm).toBeCloseTo(306, 6);
    expect(r.secondPaceSecPerKm).toBeCloseTo(294, 6);
    expect(r.paceDifferenceSecPerKm).toBeCloseTo(-12, 6);
  });
  it("positive split: marathon 1:45:00 then 2:00:00", () => {
    const r = splitBalance(42.195, 6300, 7200)!;
    expect(r.kind).toBe("positive");
    expect(r.differenceSeconds).toBe(900);
    expect(r.differencePercent).toBeCloseTo(14.2857, 3);
  });
  it("even split within 0.5 %", () => {
    expect(splitBalance(10, 1500, 1505)!.kind).toBe("even");
    expect(splitBalance(10, 1500, 1495)!.kind).toBe("even");
    expect(splitBalance(10, 1500, 1508)!.kind).toBe("positive");
  });
  it("returns null out of range or for non-finite input", () => {
    expect(splitBalance(0.5, 1000, 1000)).toBeNull();
    expect(splitBalance(251, 1000, 1000)).toBeNull();
    expect(splitBalance(10, 10, 1000)).toBeNull();
    expect(splitBalance(10, 1000, 90_000)).toBeNull();
    expect(splitBalance(10, Number.NaN, 1000)).toBeNull();
    expect(splitBalance(Number.POSITIVE_INFINITY, 1000, 1000)).toBeNull();
  });
});
