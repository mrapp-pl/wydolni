import { describe, expect, it } from "vitest";
import { CALC_GOALS, FEATURED, calcsForGoal, goalOf } from "./goals";
import { CALCULATORS } from "./registry";

describe("calculator goals", () => {
  it("puts every calculator in exactly one goal and no goal is empty", () => {
    const total = CALC_GOALS.reduce((n, g) => n + calcsForGoal(g).length, 0);
    expect(total).toBe(CALCULATORS.length);
    for (const g of CALC_GOALS) expect(calcsForGoal(g).length).toBeGreaterThan(3);
  });

  it("keeps trail and nutrition tools where a runner looks for them", () => {
    expect(goalOf("kmEffort")).toBe("trail");
    expect(goalOf("gels")).toBe("fuelGear");
    expect(goalOf("pace")).toBe("paceTime");
    expect(goalOf("predict")).toBe("before");
  });

  it("features 4–6 tools", () => {
    expect(FEATURED.length).toBeGreaterThanOrEqual(4);
    expect(FEATURED.length).toBeLessThanOrEqual(6);
  });
});
