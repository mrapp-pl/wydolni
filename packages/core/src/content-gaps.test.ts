import { describe, expect, it } from "vitest";
import { CITY_TARGETS, MISSING_CONTENT_MAX, missingCities, unverifiedCities } from "./content-gaps";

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

describe("unverifiedCities", () => {
  const city = (slug: string, verifiedAt: string | null = null) => ({ slug, name: slug, verifiedAt });
  const first = CITY_TARGETS.slice(0, 3).map((c) => c.slug);

  it("orders by the priority list, whatever the input order", () => {
    const out = unverifiedCities([city(first[2]!), city(first[0]!), city(first[1]!)]);
    expect(out.map((c) => c.slug)).toEqual(first);
  });
  it("skips cities that were already verified", () => {
    const out = unverifiedCities([city(first[0]!, "2026-12-01"), city(first[1]!), city(first[2]!, "2026-11-30")]);
    expect(out.map((c) => c.slug)).toEqual([first[1]]);
  });
  it("caps the list at 10 by default and at the given maximum", () => {
    const all = CITY_TARGETS.map((c) => city(c.slug));
    expect(unverifiedCities(all)).toHaveLength(MISSING_CONTENT_MAX);
    expect(unverifiedCities(all, 3)).toHaveLength(3);
    expect(unverifiedCities(all, 2.9)).toHaveLength(2);
    expect(unverifiedCities(all, 0)).toEqual([]);
    expect(unverifiedCities(all, -1)).toEqual([]);
    expect(unverifiedCities(all, Number.NaN)).toHaveLength(MISSING_CONTENT_MAX);
  });
  it("puts cities outside the priority list last, in input order, and does not mutate the input", () => {
    const input = [city("zzz-extra"), city("aaa-extra"), city(first[0]!)];
    const copy = [...input];
    expect(unverifiedCities(input).map((c) => c.slug)).toEqual([first[0], "zzz-extra", "aaa-extra"]);
    expect(input).toEqual(copy);
  });
  it("is empty when every city is verified or there are none", () => {
    expect(unverifiedCities([])).toEqual([]);
    expect(unverifiedCities(first.map((s) => city(s, "2026-12-01")))).toEqual([]);
  });
});
