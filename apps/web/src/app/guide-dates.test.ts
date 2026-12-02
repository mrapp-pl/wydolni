import { describe, expect, it } from "vitest";
import { GUIDE_MODIFIED } from "@/lib/guide-dates";

const sources = import.meta.glob<string>("./**/page.tsx", { query: "?raw", import: "default", eager: true });
const guides = Object.entries(sources)
  .filter(([file]) => /^\.\/\(public\)\/poradniki\/[^/]+\/page\.tsx$/.test(file))
  .map(([file, src]) => ({
  slug: /poradniki\/([^/]+)\/page\.tsx$/.exec(file)![1],
  modified: /export const MODIFIED = "([^"]+)"/.exec(src)?.[1],
}));

describe("GUIDE_MODIFIED (sitemap lastmod)", () => {
  it("finds the guides", () => {
    expect(guides.length).toBeGreaterThanOrEqual(40);
  });

  it("covers every guide and nothing else", () => {
    expect(Object.keys(GUIDE_MODIFIED).sort()).toEqual(guides.map((g) => g.slug).sort());
  });

  for (const g of guides) {
    it(`${g.slug} — equals the page's MODIFIED`, () => {
      expect(g.modified, "guide has no MODIFIED").toBeDefined();
      expect(GUIDE_MODIFIED[g.slug]).toBe(g.modified);
    });
  }
});
