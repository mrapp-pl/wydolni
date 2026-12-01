import { describe, expect, it } from "vitest";
import { mean } from "./stats";

describe("mean", () => {
  it("averages values", () => {
    expect(mean([1, 2, 3, 4])).toBe(2.5);
    expect(mean([5])).toBe(5);
    expect(mean([-2, 2])).toBe(0);
  });
  it("returns NaN for empty input (callers must guard)", () => {
    expect(mean([])).toBeNaN();
  });
});
