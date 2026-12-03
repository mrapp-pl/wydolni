import { describe, expect, it } from "vitest";
import { guideInboundCount, relatedForGuide } from "@wydolni/core/related-content";

// Internal linking guard for guides: every guide links at least one calculator, table or tool,
// and guides with a "See also" mapping actually render the block.
const sources = import.meta.glob<string>("./**/page.tsx", { query: "?raw", import: "default", eager: true });
const guides = Object.entries(sources)
  .filter(([file]) => /^\.\/\(public\)\/poradniki\/[^/]+\/page\.tsx$/.test(file))
  .map(([file, src]) => ({ slug: /poradniki\/([^/]+)\/page\.tsx$/.exec(file)![1], src }));

const TOOL_LINK = /calcPath\(|\/kalkulatory|\/narzedzia|\/tabela-tempa|\/tempo|\/plan-na-cel|\/plany/;

describe("guides: internal links", () => {
  it("finds the guides", () => {
    expect(guides.length).toBeGreaterThanOrEqual(40);
  });

  for (const g of guides) {
    it(`${g.slug} — links a calculator, table or tool`, () => {
      expect(g.src).toMatch(TOOL_LINK);
    });

    it(`${g.slug} — shows "See also" when it has a mapping, and never links itself`, () => {
      const refs = relatedForGuide(g.slug);
      // ArticleLayout renders the block from its `related` prop.
      if (refs.length > 0) expect(g.src).toMatch(/<RelatedContent|related=\{relatedForGuide\(/);
      expect(refs.some((r) => r.kind === "guide" && r.slug === g.slug)).toBe(false);
    });
  }

  it("the six guides that lacked 'See also' now have 2-3 targets", () => {
    for (const slug of ["bieganie-pod-gore", "bieganie-pod-wiatr", "bieganie-po-zmroku", "ile-tygodni-przygotowan", "jak-wybrac-buty-biegowe", "bieganie-z-psem"]) {
      const n = relatedForGuide(slug).length;
      expect(n, slug).toBeGreaterThanOrEqual(2);
      expect(n, slug).toBeLessThanOrEqual(3);
    }
  });

  it("every guide has at least 3 inbound links: the hub plus two or more 'See also' mappings", () => {
    const weak = guides.filter((g) => guideInboundCount(g.slug) < 2).map((g) => `${g.slug}: ${guideInboundCount(g.slug)}`);
    expect(weak).toEqual([]);
  });
});
