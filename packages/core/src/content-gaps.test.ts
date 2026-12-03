import { describe, expect, it } from "vitest";
import { CITY_TARGETS, MISSING_CONTENT_MAX, missingCities } from "./content-gaps";

describe("CITY_TARGETS", () => {
  it("has unique, url-safe slugs and non-empty names", () => {
    const slugs = CITY_TARGETS.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const c of CITY_TARGETS) {
      expect(c.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(c.name.trim()).not.toBe("");
    }
  });
  it("is about 40-60 cities", () => {
    expect(CITY_TARGETS.length).toBeGreaterThanOrEqual(40);
    expect(CITY_TARGETS.length).toBeLessThanOrEqual(60);
  });
});

describe("missingCities", () => {
  it("returns at most 10 by default, in priority order", () => {
    const out = missingCities([]);
    expect(out).toHaveLength(MISSING_CONTENT_MAX);
    expect(out.map((c) => c.slug)).toEqual(CITY_TARGETS.slice(0, 10).map((c) => c.slug));
  });
  it("shrinks when a city file is added", () => {
    const before = missingCities([], 100);
    const after = missingCities(["warszawa"], 100);
    expect(after).toHaveLength(before.length - 1);
    expect(after.some((c) => c.slug === "warszawa")).toBe(false);
  });
  it("is stable and ignores unknown slugs and input order", () => {
    expect(missingCities(["x", "krakow", "warszawa"])).toEqual(missingCities(["warszawa", "krakow", "y"]));
  });
  it("returns an empty list when everything exists", () => {
    expect(missingCities(CITY_TARGETS.map((c) => c.slug), 100)).toEqual([]);
  });
  it("handles odd limits", () => {
    expect(missingCities([], 0)).toEqual([]);
    expect(missingCities([], -3)).toEqual([]);
    expect(missingCities([], 2.9)).toHaveLength(2);
    expect(missingCities([], Number.NaN)).toHaveLength(MISSING_CONTENT_MAX);
  });
});
