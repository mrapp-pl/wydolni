import { describe, expect, it } from "vitest";
import { longRunShare } from "./long-run-share";

describe("longRunShare", () => {
  it("12 km of 40 km is 30 % and within the band", () => {
    const r = longRunShare(40, 12)!;
    expect(r.sharePercent).toBeCloseTo(30, 9);
    expect(r.kind).toBe("within");
    expect(r.otherKm).toBe(28);
    expect(r.bandMinKm).toBeCloseTo(10, 9);
    expect(r.bandMaxKm).toBeCloseTo(14, 9);
  });
  it("band edges count as within", () => {
    expect(longRunShare(40, 10)!.kind).toBe("within");
    expect(longRunShare(40, 14)!.kind).toBe("within");
  });
  it("below and above the band", () => {
    expect(longRunShare(60, 10)!.kind).toBe("below");
    expect(longRunShare(30, 18)!.kind).toBe("above");
    expect(longRunShare(30, 18)!.sharePercent).toBeCloseTo(60, 9);
  });
  it("a single run equal to the whole week is 100 %", () => {
    const r = longRunShare(20, 20)!;
    expect(r.sharePercent).toBe(100);
    expect(r.otherKm).toBe(0);
  });
  it("returns null out of range, when the long run exceeds the week, or for non-finite input", () => {
    expect(longRunShare(4, 2)).toBeNull();
    expect(longRunShare(301, 20)).toBeNull();
    expect(longRunShare(40, 0.5)).toBeNull();
    expect(longRunShare(40, 101)).toBeNull();
    expect(longRunShare(20, 25)).toBeNull();
    expect(longRunShare(Number.NaN, 10)).toBeNull();
    expect(longRunShare(40, Number.POSITIVE_INFINITY)).toBeNull();
  });
});
