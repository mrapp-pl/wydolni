import { describe, expect, it } from "vitest";
import { weekMonotony } from "./training-monotony";

describe("weekMonotony", () => {
  it("returns null with fewer than 5 days or no load", () => {
    expect(weekMonotony([50, 50, 50, 50])).toBeNull();
    expect(weekMonotony([0, 0, 0, 0, 0, 0, 0])).toBeNull();
    expect(weekMonotony([])).toBeNull();
  });

  it("handles SD = 0 (flat week) without dividing by zero", () => {
    const r = weekMonotony([40, 40, 40, 40, 40, 40, 40]);
    expect(r?.monotony).toBeNull();
    expect(r?.strain).toBeNull();
    expect(r?.label).toBe("even");
  });

  it("a hard/easy week with rest days reads as varied", () => {
    const r = weekMonotony([80, 0, 30, 0, 90, 0, 40]);
    expect(r?.label).toBe("varied");
    expect(r?.monotony).toBeLessThan(2);
    expect(r?.strain).toBeGreaterThan(0);
  });

  it("a near-flat week without easy days reads as even", () => {
    const r = weekMonotony([60, 62, 58, 61, 60, 59, 62]);
    expect(r?.label).toBe("even");
    expect(r?.monotony).toBeGreaterThanOrEqual(2);
  });

  it("uses only the last 7 values and ignores invalid ones", () => {
    const r = weekMonotony([500, 500, 80, 0, 30, 0, 90, 0, 40, Number.NaN]);
    expect(r?.days).toBe(7);
    expect(r?.meanLoad).toBe(34.3);
  });
});
