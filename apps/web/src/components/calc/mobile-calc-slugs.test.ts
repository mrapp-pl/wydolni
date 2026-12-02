import { describe, expect, it } from "vitest";
import { MOBILE_CALC_SLUGS } from "@wydolni/core/site";
import { CALCULATORS } from "./registry";

// The mobile app links to the web method page of each calculator, so the slugs must match the web registry.
describe("MOBILE_CALC_SLUGS", () => {
  for (const [id, slug] of Object.entries(MOBILE_CALC_SLUGS)) {
    it(`${id} points at the web calculator page`, () => {
      expect(CALCULATORS.find((c) => c.id === id)?.slug).toBe(slug);
    });
  }
});
