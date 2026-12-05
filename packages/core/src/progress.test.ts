import { describe, expect, it } from "vitest";
import { progressOf, rangeParts } from "./progress";

describe("progressOf", () => {
  it("is under, met (±5 %), over", () => {
    expect(progressOf(1000, 2000)).toMatchObject({ state: "under", fraction: 0.5, over: 0 });
    expect(progressOf(2050, 2000).state).toBe("met");
    expect(progressOf(1950, 2000).state).toBe("met");
    const over = progressOf(3000, 2000);
    expect(over.state).toBe("over");
    expect(over.fraction).toBe(1);
    expect(over.over).toBeCloseTo(0.5);
  });
  it("has no state without a usable target and never goes negative", () => {
    expect(progressOf(10, 0).state).toBe("none");
    expect(progressOf(10, Number.NaN).state).toBe("none");
    expect(progressOf(Number.NaN, 100).state).toBe("none");
    expect(progressOf(-5, 100).fraction).toBe(0);
  });
});

describe("rangeParts", () => {
  it("keeps a real range and orders swapped bounds", () => {
    expect(rangeParts(420, 560)).toEqual({ text: ["420", "560"], single: false });
    expect(rangeParts(560, 420).text).toEqual(["420", "560"]);
  });
  it("collapses a very narrow range and a zero range", () => {
    expect(rangeParts(500, 505).single).toBe(true);
    expect(rangeParts(0, 0)).toEqual({ text: ["0"], single: true });
  });
});

import { stepPortion } from "./progress";

describe("stepPortion", () => {
  it("moves by 10 g and snaps to the grid", () => {
    expect(stepPortion(100, 1)).toBe(110);
    expect(stepPortion(100, -1)).toBe(90);
    expect(stepPortion(137, 1)).toBe(140);
    expect(stepPortion(137, -1)).toBe(130);
  });
  it("clamps and survives bad input", () => {
    expect(stepPortion(5, -1)).toBe(0);
    expect(stepPortion(1995, 1)).toBe(2000);
    expect(stepPortion(Number.NaN, 1)).toBe(0);
    expect(stepPortion(50, 1, { step: 25, max: 60 })).toBe(60);
  });
});
