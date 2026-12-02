import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PACE_PAGES, pacePageSlug } from "@wydolni/core/pace-table";
import { pacePageMetadata } from "@/components/calc/PacePage";
import sitemap from "@/app/sitemap";

describe("pace pages", () => {
  const entries = sitemap();
  const descriptions = new Set<string>();
  for (const p of PACE_PAGES) {
    const slug = pacePageSlug(p);
    it(`${slug} has a route folder, a sitemap entry and unique short meta`, () => {
      expect(existsSync(join(__dirname, slug, "page.tsx"))).toBe(true);
      expect(entries.some((e) => e.url.endsWith(`/tabela-tempa/${slug}`))).toBe(true);
      const m = pacePageMetadata(p);
      expect(String(m.description).length).toBeLessThan(160);
      expect(descriptions.has(String(m.description))).toBe(false);
      descriptions.add(String(m.description));
    });
  }
});
