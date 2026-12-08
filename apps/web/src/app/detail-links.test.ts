import { describe, expect, it } from "vitest";
import { relatedForCalculator } from "@wydolni/core/related-content";
import { CALCULATORS } from "@/components/calc/registry";
import { readCityPages } from "@/lib/city-catalog-files";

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
    expect(src).toContain("relatedRaces(");
    expect(src).toContain("similar.map(");
  });

  it("city pages link the tools and every other city", () => {
    const src = srcOf("./(public)/bieganie/[miasto]/page.tsx");
    expect(src).toContain("readCityPages().filter((c) => c.slug !== city.slug)");
    const hrefs = [...src.matchAll(/href: "(\/[a-z-]+)"/g)].map((m) => m[1] as string);
    expect(hrefs.length).toBeGreaterThanOrEqual(3);
    for (const href of hrefs) expect(routeExists(href), href).toBe(true);
  });

  it("calculator pages render sibling calculators, related pages and related guides inside the related-pages block", () => {
    const src = srcOf("./(public)/kalkulatory/[slug]/page.tsx");
    for (const block of ["<RelatedCalcs", "<RelatedPages", "guides={relatedLinks("]) expect(src).toContain(block);
  });

  it("calculator related-content mappings never point a calculator at an empty reference", () => {
    for (const id of ["predict", "marathon", "trainingPaces", "netTime"]) {
      const refs = relatedForCalculator(id);
      expect(refs.length, id).toBeGreaterThan(0);
      for (const r of refs) expect(r.slug, id).not.toBe("");
    }
  });

  it("every calculator links at least 3 distinct other calculators that exist", () => {
    const ids = new Set<string>(CALCULATORS.map((c) => c.id));
    for (const c of CALCULATORS) {
      expect(new Set(c.related).size, `${c.id}: duplicates`).toBe(c.related.length);
      expect(c.related.length, c.id).toBeGreaterThanOrEqual(3);
      for (const r of c.related) {
        expect(r, `${c.id}: self link`).not.toBe(c.id);
        expect(ids.has(r), `${c.id} -> ${r}`).toBe(true);
      }
    }
  });

  it("every calculator has at least one inbound link from another calculator", () => {
    const inbound = new Map<string, number>(CALCULATORS.map((c) => [c.id, 0]));
    for (const c of CALCULATORS) for (const r of c.related) inbound.set(r, (inbound.get(r) ?? 0) + 1);
    const orphans = [...inbound].filter(([, n]) => n === 0).map(([id]) => id);
    expect(orphans).toEqual([]);
  });

  it("the city catalog is large enough that every city page links at least 3 other cities", () => {
    expect(readCityPages().length).toBeGreaterThanOrEqual(4);
  });
});
