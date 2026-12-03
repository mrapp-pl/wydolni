import { describe, expect, it } from "vitest";
import { RELATED_MAX, allRelatedRefs, guideInboundCount, relatedForCalculator, relatedForDistanceKm } from "./related-content";

describe("related content mapping", () => {
  it("buckets distances: 5 km, 10 km, half marathon and longer runs, marathon", () => {
    expect(relatedForDistanceKm(5)[0]).toEqual({ kind: "guide", slug: "pierwszy-start-na-5-km" });
    expect(relatedForDistanceKm(10)[0]).toEqual({ kind: "guide", slug: "pierwsze-10-km" });
    expect(relatedForDistanceKm(21.0975)[0]).toEqual({ kind: "guide", slug: "pierwszy-polmaraton" });
    expect(relatedForDistanceKm(30)[0]).toEqual({ kind: "guide", slug: "pierwszy-polmaraton" });
    expect(relatedForDistanceKm(42.195)[0]).toEqual({ kind: "guide", slug: "tapering-przed-maratonem" });
  });

  it("returns nothing for an invalid distance or an unknown calculator", () => {
    expect(relatedForDistanceKm(0)).toEqual([]);
    expect(relatedForDistanceKm(Number.NaN)).toEqual([]);
    expect(relatedForCalculator("nope")).toEqual([]);
  });

  it("never maps more candidates than a block can show plus a few spare, and has no repeated target in one list", () => {
    for (const refs of [relatedForDistanceKm(5), relatedForDistanceKm(42), relatedForCalculator("pace"), relatedForCalculator("predict")]) {
      expect(refs.length).toBeLessThanOrEqual(RELATED_MAX);
      expect(new Set(refs.map((r) => `${r.kind}:${r.slug}`)).size).toBe(refs.length);
    }
  });

  it("collects every reference", () => {
    expect(allRelatedRefs().length).toBeGreaterThan(20);
  });
});

describe("guideInboundCount", () => {
  it("counts mapping references to a guide and is zero for unknown slugs", () => {
    expect(guideInboundCount("jak-czytac-tempo")).toBeGreaterThanOrEqual(10);
    expect(guideInboundCount("no-such-guide")).toBe(0);
  });
});
