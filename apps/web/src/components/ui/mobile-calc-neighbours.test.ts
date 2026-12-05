import { describe, expect, it } from "vitest";
import { MOBILE_CALCULATORS, MOBILE_CALC_GOAL, mobileCalcNeighbours } from "../../../../mobile/src/components/calc/registry";

describe("mobile calculator neighbours (next step under a tool)", () => {
  it("never contains the tool itself, stays in the goal and has no duplicates", () => {
    for (const { id } of MOBILE_CALCULATORS) {
      const next = mobileCalcNeighbours(id);
      expect(next).not.toContain(id);
      expect(new Set(next).size).toBe(next.length);
      expect(next.length).toBeLessThanOrEqual(3);
      for (const other of next) expect(MOBILE_CALC_GOAL[other]).toBe(MOBILE_CALC_GOAL[id]);
    }
  });

  it("starts after the tool in goal order and wraps around", () => {
    expect(mobileCalcNeighbours("pace")).toEqual(["speed", "treadmillSpeed", "timeConvert"]);
    const last = MOBILE_CALCULATORS.filter((c) => MOBILE_CALC_GOAL[c.id] === "paceTime").at(-1)!.id;
    expect(mobileCalcNeighbours(last)[0]).toBe("pace");
  });

  it("a goal with a single other tool returns just that one", () => {
    expect(mobileCalcNeighbours("carbo")).toContain("gels");
  });
});
