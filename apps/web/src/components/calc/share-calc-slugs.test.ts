import { describe, expect, it } from "vitest";
import { SHARE_CALC_SLUGS } from "@wydolni/core/share-message";
import { CALCULATORS } from "./registry";

// Links shared from the mobile app must open the matching web calculator page.
describe("SHARE_CALC_SLUGS", () => {
  for (const [id, slug] of Object.entries(SHARE_CALC_SLUGS)) {
    it(`${id} matches the web registry`, () => {
      expect(CALCULATORS.find((c) => c.id === id)?.slug).toBe(slug);
    });
  }
});
