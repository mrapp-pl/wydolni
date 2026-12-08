import { describe, expect, it } from "vitest";
import { PLAN_PAGES, PLAN_VARIANTS, BASE_PLAN_PAGES, PUBLISHED_PLAN_SLUGS } from "./plan-page";
import { PLAN_VARIANT_BASE } from "./plan-variant-slugs";

describe("PLAN_VARIANT_BASE", () => {
  it("maps every variant slug to a published base plan page", () => {
    const baseSlugs = new Set(BASE_PLAN_PAGES.map((p) => p.slug));
    for (const [variant, base] of Object.entries(PLAN_VARIANT_BASE)) {
      expect(PUBLISHED_PLAN_SLUGS, variant).toContain(variant);
      expect(baseSlugs.has(base), `${variant} → ${base}`).toBe(true);
    }
  });

  it("never maps a base page to itself or chains variants", () => {
    for (const [variant, base] of Object.entries(PLAN_VARIANT_BASE)) {
      expect(variant).not.toBe(base);
      expect(PLAN_VARIANT_BASE[base], base).toBeUndefined();
    }
  });

  it("flags exactly the mapped plan pages as variants", () => {
    expect(PLAN_VARIANTS.map((p) => p.slug).sort()).toEqual(Object.keys(PLAN_VARIANT_BASE).sort());
    for (const p of PLAN_VARIANTS) expect(p.variantOf).toBe(PLAN_VARIANT_BASE[p.slug]);
    expect(PLAN_PAGES.length).toBe(BASE_PLAN_PAGES.length + PLAN_VARIANTS.length);
  });

  it("returns undefined for a slug that is not a variant (missing key)", () => {
    expect(PLAN_VARIANT_BASE["5-km"]).toBeUndefined();
    expect(PLAN_VARIANT_BASE["no-such-plan"]).toBeUndefined();
  });
});
