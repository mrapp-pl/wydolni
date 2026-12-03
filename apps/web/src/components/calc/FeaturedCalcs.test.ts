import { describe, expect, it } from "vitest";
import { featuredExample } from "./FeaturedCalcs";
import { FEATURED } from "./goals";

describe("featured examples (computed by core)", () => {
  it("every featured tool has a computed example", () => {
    for (const id of FEATURED) expect(featuredExample(id), id).not.toBeNull();
  });
  it("10 km in 50:00 is 5:00 per km", () => {
    expect(featuredExample("pace")).toBe("5:00");
  });
  it("km-effort of 30 km with 1200 m up is 42", () => {
    expect(featuredExample("kmEffort")).toBe("42");
  });
});
