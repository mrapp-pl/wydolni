import { describe, expect, it } from "vitest";
import { FEATURED_EXAMPLE_IDS, calcExample } from "./calc-examples";

describe("calcExample", () => {
  it("has a result for every featured tool", () => {
    for (const id of FEATURED_EXAMPLE_IDS) expect(calcExample(id), id).not.toBeNull();
  });
  it("10 km in 50:00 is 5:00 per km, and 30 km with 1200 m up is 42 km-effort", () => {
    expect(calcExample("pace")).toBe("5:00");
    expect(calcExample("kmEffort")).toBe("42");
  });
  it("never prints 60 seconds", () => {
    for (const id of FEATURED_EXAMPLE_IDS) expect(calcExample(id)).not.toMatch(/:60/);
  });
});
