import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DISTANCE_IN_TIME_MINUTES, distanceInTimeSlug } from "@wydolni/core/pace-table";
import sitemap from "@/app/sitemap";

describe("distance-in-time pages", () => {
  const entries = sitemap();
  for (const m of DISTANCE_IN_TIME_MINUTES) {
    it(`${m} min has a route folder and a sitemap entry`, () => {
      const slug = distanceInTimeSlug(m);
      expect(existsSync(join(__dirname, slug, "page.tsx"))).toBe(true);
      expect(entries.some((e) => e.url.endsWith(`/tabela-tempa/${slug}`))).toBe(true);
    });
  }
});
