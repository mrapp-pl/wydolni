import { describe, expect, it } from "vitest";
import { readStepParam } from "./PaceBandTool";

describe("readStepParam", () => {
  it("accepts 1, 2 and 5", () => {
    expect(readStepParam("1")).toBe(1);
    expect(readStepParam("2")).toBe(2);
    expect(readStepParam("5")).toBe(5);
  });
  it("falls back to 5 km for anything else", () => {
    for (const v of [null, "", "3", "0", "-1", "abc", "1.5", "1; drop"]) expect(readStepParam(v)).toBe(5);
  });
});
