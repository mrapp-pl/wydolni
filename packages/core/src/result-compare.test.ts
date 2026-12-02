import { describe, expect, it } from "vitest";
import { compareResults } from "./result-compare";

describe("compareResults", () => {
  it("equal times give zero difference", () => {
    const r = compareResults(10, 3000, 3000)!;
    expect(r.verdict).toBe("equal");
    expect(r.diffSeconds).toBe(0);
    expect(r.changePercent).toBe(0);
    expect(r.paceDiffSeconds).toBe(0);
  });

  it("faster second result: negative difference and percent", () => {
    const r = compareResults(10, 3000, 2940)!; // 50:00 -> 49:00
    expect(r.verdict).toBe("bFaster");
    expect(r.diffSeconds).toBe(-60);
    expect(r.changePercent).toBe(-2);
    expect(r.paceA).toBe(300);
    expect(r.paceB).toBe(294);
    expect(r.paceDiffSeconds).toBe(-6);
  });

  it("slower second result: positive difference and percent", () => {
    const r = compareResults(21.0975, 6000, 6300)!;
    expect(r.verdict).toBe("bSlower");
    expect(r.diffSeconds).toBe(300);
    expect(r.changePercent).toBe(5);
  });

  it("rounds the percent to one decimal place", () => {
    expect(compareResults(5, 1500, 1495)!.changePercent).toBe(-0.3);
  });

  it("rejects non-finite, zero and negative input", () => {
    expect(compareResults(10, NaN, 3000)).toBeNull();
    expect(compareResults(10, 3000, Infinity)).toBeNull();
    expect(compareResults(10, -1, 3000)).toBeNull();
    expect(compareResults(10, 3000, 0)).toBeNull();
    expect(compareResults(0, 3000, 3000)).toBeNull();
    expect(compareResults(10, 0.2, 3000)).toBeNull();
  });
});
