import { describe, expect, it } from "vitest";
import { round1, round2 } from "./round";

describe("round1", () => {
  it("rounds to one decimal place", () => {
    expect(round1(12.34)).toBe(12.3);
    expect(round1(12.36)).toBe(12.4);
    expect(round1(5)).toBe(5);
    expect(round1(0)).toBe(0);
  });
  it("rounds negative values", () => {
    expect(round1(-1.26)).toBe(-1.3);
  });
});

describe("round2", () => {
  it("rounds to two decimal places, same as the inline Math.round form", () => {
    for (const v of [0, 5, 12.344, 12.346, 1.005, 0.1 + 0.2, -1.256]) {
      expect(round2(v)).toBe(Math.round(v * 100) / 100);
    }
    expect(round2(12.346)).toBe(12.35);
  });
});
