import { describe, expect, it } from "vitest";
import { shoeCost } from "./shoe-cost";

describe("shoeCost", () => {
  it("600 zł for 600 km, 30 km a week", () => {
    const r = shoeCost(600, 600, 30)!;
    expect(r.zlPerKm).toBe(1);
    expect(r.zlPer10Km).toBe(10);
    expect(r.weeksLasting).toBe(20);
    expect(r.pairsPerYear).toBeCloseTo(2.6, 10);
    expect(r.zlPerYear).toBeCloseTo(1560, 6);
  });
  it("accepts the range edges", () => {
    expect(shoeCost(20, 100, 1)).not.toBeNull();
    expect(shoeCost(3000, 3000, 300)).not.toBeNull();
  });
  it("returns null out of range or for non-finite input", () => {
    expect(shoeCost(19, 600, 30)).toBeNull();
    expect(shoeCost(3001, 600, 30)).toBeNull();
    expect(shoeCost(600, 99, 30)).toBeNull();
    expect(shoeCost(600, 3001, 30)).toBeNull();
    expect(shoeCost(600, 600, 0.5)).toBeNull();
    expect(shoeCost(600, 600, 301)).toBeNull();
    expect(shoeCost(Number.NaN, 600, 30)).toBeNull();
    expect(shoeCost(600, Number.POSITIVE_INFINITY, 30)).toBeNull();
  });
});
