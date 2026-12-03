import { describe, expect, it } from "vitest";
import { guideOgHeadline } from "./guide-og";

describe("guideOgHeadline", () => {
  it("folds Polish letters to ASCII and caps the length", () => {
    expect(guideOgHeadline("Jak wybrać klub lub grupę biegową: na co patrzeć")).toBe("Jak wybrac klub lub grupe biegowa: na co patrzec");
    const long = guideOgHeadline("Bardzo długi tytuł poradnika ".repeat(6));
    expect(long.length).toBeLessThanOrEqual(70);
    expect(long).toMatch(/\.\.\.$/);
  });

  it("falls back to the brand name for an empty title", () => {
    expect(guideOgHeadline("")).toBe("Wydolni");
  });
});
