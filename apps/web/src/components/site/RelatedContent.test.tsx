import { existsSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { allRelatedRefs, relatedForCalculator, relatedForDistanceKm, RELATED_MAX } from "@wydolni/core/related-content";
import { CALCULATORS } from "@/components/calc/registry";
import { GUIDE_LABELS, RelatedContent, relatedLink, relatedLinks } from "./RelatedContent";

describe("RelatedContent", () => {
  it("every mapped guide exists as a page with a label and every mapped glossary term exists", () => {
    for (const ref of allRelatedRefs()) {
      const link = relatedLink(ref);
      expect(link, `${ref.kind}:${ref.slug}`).not.toBeNull();
      expect(link!.label.length).toBeGreaterThan(0);
      if (ref.kind === "guide") {
        expect(GUIDE_LABELS[ref.slug], ref.slug).toBeDefined();
        expect(existsSync(join(__dirname, "../../app/(public)/poradniki", ref.slug, "page.tsx")), ref.slug).toBe(true);
      }
    }
  });

  it("only maps calculator ids that exist in the registry", () => {
    const ids = new Set(CALCULATORS.map((c) => c.id as string));
    for (const id of ["pace", "predict", "marathon", "taper", "netTime", "daylight", "kmEffort", "slopePace"]) {
      expect(ids.has(id), id).toBe(true);
      expect(relatedForCalculator(id).length, id).toBeGreaterThan(0);
    }
  });

  it("shows at most three links and skips ones the page already has", () => {
    const refs = relatedForDistanceKm(42.195);
    expect(relatedLinks(refs)).toHaveLength(RELATED_MAX);
    const skipped = relatedLinks(refs, ["/poradniki/tapering-przed-maratonem"]);
    expect(skipped.map((l) => l.href)).not.toContain("/poradniki/tapering-przed-maratonem");
    expect(skipped).toHaveLength(2);
  });

  it("renders a labelled section with links, and nothing when there is nothing to show", () => {
    const html = renderToStaticMarkup(<RelatedContent refs={relatedForDistanceKm(10)} />);
    expect(html).toContain("Zobacz też");
    expect(html).toContain('href="/poradniki/pierwsze-10-km"');
    expect(renderToStaticMarkup(<RelatedContent refs={[]} />)).toBe("");
  });
});
