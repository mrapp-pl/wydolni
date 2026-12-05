import { describe, expect, it } from "vitest";
import { normalizeSearchText } from "./search-text";

describe("normalizeSearchText", () => {
  it("lowercases and strips Polish diacritics, including ł", () => {
    expect(normalizeSearchText("Łódź Żółć")).toBe("lodz zolc");
    expect(normalizeSearchText("Półmaraton Gdańsk")).toBe("polmaraton gdansk");
  });

  it("collapses whitespace and trims", () => {
    expect(normalizeSearchText("  bieg \t na   10 km \n")).toBe("bieg na 10 km");
  });

  it("returns an empty string for blank input", () => {
    expect(normalizeSearchText("")).toBe("");
    expect(normalizeSearchText("   ")).toBe("");
  });

  it("is idempotent", () => {
    const once = normalizeSearchText("Wrocław  Maraton");
    expect(normalizeSearchText(once)).toBe(once);
  });
});
