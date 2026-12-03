import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { allRelatedRefs, relatedForCalculator, relatedForDistanceKm, relatedForGuide, RELATED_MAX } from "@wydolni/core/related-content";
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

  it("at least 8 guides show a glossary block with 2+ links, and each guide page renders it", () => {
    const dir = join(__dirname, "../../app/(public)/poradniki");
    const slugs = readdirSync(dir).filter((d) => existsSync(join(dir, d, "page.tsx")) && relatedForGuide(d).length > 0);
    expect(slugs.length).toBeGreaterThanOrEqual(8);
    for (const slug of slugs) {
      expect(relatedLinks(relatedForGuide(slug)).length, slug).toBeGreaterThanOrEqual(2);
      expect(readFileSync(join(dir, slug, "page.tsx"), "utf8"), slug).toContain(`relatedForGuide("${slug}")`);
    }
  });
  it("every guide page has a non-empty 'See also' block without self-links", () => {
    const dir = join(__dirname, "../../app/(public)/poradniki");
    const slugs = readdirSync(dir).filter((d) => existsSync(join(dir, d, "page.tsx")));
    for (const slug of slugs) {
      const refs = relatedForGuide(slug);
      expect(refs.length, slug).toBeGreaterThan(0);
      expect(refs.some((r) => r.kind === "guide" && r.slug === slug), `${slug} links to itself`).toBe(false);
      expect(readFileSync(join(dir, slug, "page.tsx"), "utf8"), slug).toContain(`relatedForGuide("${slug}")`);
    }
  });

  it("previously weakly linked guides get at least 2 inbound links from other guides", () => {
    const dir = join(__dirname, "../../app/(public)/poradniki");
    const slugs = readdirSync(dir).filter((d) => existsSync(join(dir, d, "page.tsx")));
    for (const target of ["bieg-noworoczny", "bieganie-z-kims-o-innym-tempie", "ile-razy-w-tygodniu-biegac", "jaki-zegarek-do-biegania", "profil-wysokosciowy-trasy"]) {
      const inbound = slugs.filter((s) => s !== target && relatedForGuide(s).some((r) => r.kind === "guide" && r.slug === target));
      expect(inbound.length, target).toBeGreaterThanOrEqual(2);
    }
  });
});
