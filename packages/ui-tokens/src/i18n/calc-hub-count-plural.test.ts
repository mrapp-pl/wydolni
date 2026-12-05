import { describe, expect, it } from "vitest";
import { tp } from "./index";

describe("calculators hub count plural", () => {
  it("uses the right Polish form", () => {
    expect(tp("calc.hub.countLabel", 1)).toBe("1 kalkulator");
    expect(tp("calc.hub.countLabel", 2)).toBe("2 kalkulatory");
    expect(tp("calc.hub.countLabel", 3)).toBe("3 kalkulatory");
    expect(tp("calc.hub.countLabel", 5)).toBe("5 kalkulatorów");
    expect(tp("calc.hub.countLabel", 22)).toBe("22 kalkulatory");
  });
});
