import { describe, expect, it } from "vitest";
import { raceBudget } from "./race-budget";

describe("raceBudget", () => {
  it("half marathon: entry 150, travel 100, stay 200, extras 50", () => {
    const r = raceBudget(150, 100, 200, 50, 21.0975, 1)!;
    expect(r.totalZl).toBe(500);
    expect(r.zlPerKm).toBeCloseTo(23.7, 1);
    expect(r.entryPercent).toBe(30);
    expect(r.seasonZl).toBe(500);
  });
  it("season total multiplies by the number of starts", () => {
    expect(raceBudget(100, 0, 0, 0, 10, 4)!.seasonZl).toBe(400);
  });
  it("a free local start costs nothing and has 0% entry share", () => {
    const r = raceBudget(0, 0, 0, 0, 5, 1)!;
    expect(r.totalZl).toBe(0);
    expect(r.zlPerKm).toBe(0);
    expect(r.entryPercent).toBe(0);
  });
  it("returns null out of range, for fractional starts or non-finite input", () => {
    expect(raceBudget(-1, 0, 0, 0, 10, 1)).toBeNull();
    expect(raceBudget(3001, 0, 0, 0, 10, 1)).toBeNull();
    expect(raceBudget(100, 10001, 0, 0, 10, 1)).toBeNull();
    expect(raceBudget(100, 0, 10001, 0, 10, 1)).toBeNull();
    expect(raceBudget(100, 0, 0, 5001, 10, 1)).toBeNull();
    expect(raceBudget(100, 0, 0, 0, 0.5, 1)).toBeNull();
    expect(raceBudget(100, 0, 0, 0, 251, 1)).toBeNull();
    expect(raceBudget(100, 0, 0, 0, 10, 0)).toBeNull();
    expect(raceBudget(100, 0, 0, 0, 10, 51)).toBeNull();
    expect(raceBudget(100, 0, 0, 0, 10, 1.5)).toBeNull();
    expect(raceBudget(Number.NaN, 0, 0, 0, 10, 1)).toBeNull();
  });
});
