import { describe, expect, it } from "vitest";
import { relatedForCalculator } from "@wydolni/core/related-content";

// Internal linking guard for detail pages (races, cities, calculators): each template must keep rendering its
// sibling / related-links block, and the static links it hard-codes must point at routes that exist.
const sources = import.meta.glob<string>("./**/page.tsx", { query: "?raw", import: "default", eager: true });
const srcOf = (file: string): string => {
  const src = sources[file];
  if (src === undefined) throw new Error(`missing page source: ${file}`);
  return src;
};
const routeExists = (route: string): boolean =>
  Object.keys(sources).some((f) => f === `./(public)${route}/page.tsx` || f.startsWith(`./(public)${route}/`));

describe("detail pages: internal links", () => {
  it("race pages render the similar-races block", () => {
    const src = srcOf("./(public)/starty/[slug]/page.tsx");
    expect(src).toContain("similarRaces(");
    expect(src).toContain("similar.map(");
  });

  it("city pages link the tools and every other city", () => {
    const src = srcOf("./(public)/bieganie/[miasto]/page.tsx");
    expect(src).toContain("readCityPages().filter((c) => c.slug !== city.slug)");
    const hrefs = [...src.matchAll(/href: "(\/[a-z-]+)"/g)].map((m) => m[1] as string);
    expect(hrefs.length).toBeGreaterThanOrEqual(3);
    for (const href of hrefs) expect(routeExists(href), href).toBe(true);
  });

  it("calculator pages render sibling calculators, related pages and related content", () => {
    const src = srcOf("./(public)/kalkulatory/[slug]/page.tsx");
    for (const block of ["<RelatedCalcs", "<RelatedPages", "<RelatedContent"]) expect(src).toContain(block);
  });

  it("calculator related-content mappings never point a calculator at an empty reference", () => {
    for (const id of ["predict", "marathon", "trainingPaces", "netTime"]) {
      const refs = relatedForCalculator(id);
      expect(refs.length, id).toBeGreaterThan(0);
      for (const r of refs) expect(r.slug, id).not.toBe("");
    }
  });
});
