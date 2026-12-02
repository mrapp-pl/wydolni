import { describe, expect, it } from "vitest";
import { mmss } from "./RunWalkTable";

describe("mmss", () => {
  it("rounds fractional seconds", () => {
    expect(mmss(90.4)).toBe("1 min 30 s");
  });
  it("omits zero seconds", () => {
    expect(mmss(60)).toBe("1 min");
  });
  it("carries 59.6 s into the next minute", () => {
    expect(mmss(59.6)).toBe("1 min");
  });
  it("never goes negative", () => {
    expect(mmss(-3)).toBe("0 min");
  });
});
