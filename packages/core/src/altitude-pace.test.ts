import { describe, expect, it } from "vitest";
import { altitudePace } from "./altitude-pace";

describe("altitudePace", () => {
  it("no change at and below the threshold", () => {
    expect(altitudePace(300, 0)!.adjustedPaceSPerKm).toBe(300);
    expect(altitudePace(300, 600)!.changePct).toBe(0);
    expect(altitudePace(300, 600)!.extraSecPerKm).toBe(0);
  });
  it("2000 m slows the pace by about 4.9%", () => {
    const r = altitudePace(300, 2000)!;
    expect(r.changePct).toBe(4.9);
    expect(r.adjustedPaceSPerKm).toBeCloseTo(314.7, 1);
    expect(r.extraSecPerKm).toBeCloseTo(14.7, 1);
  });
  it("is monotonic: higher altitude never gives a faster pace", () => {
    let prev = 0;
    for (let a = 0; a <= 4500; a += 150) {
      const p = altitudePace(330, a)!.adjustedPaceSPerKm;
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
  });
  it("returns null out of range or for non-finite input", () => {
    expect(altitudePace(89, 1000)).toBeNull();
    expect(altitudePace(1201, 1000)).toBeNull();
    expect(altitudePace(300, -1)).toBeNull();
    expect(altitudePace(300, 4501)).toBeNull();
    expect(altitudePace(Number.NaN, 1000)).toBeNull();
    expect(altitudePace(300, Number.POSITIVE_INFINITY)).toBeNull();
  });
});
