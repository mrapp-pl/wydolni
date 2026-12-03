import { describe, expect, it } from "vitest";
import sitemap from "./sitemap";

describe("sitemap: lastmod", () => {
  const entries = sitemap();

  it("strony statyczne bez własnej daty nie mają lastModified", () => {
    for (const path of ["/kalkulatory", "/tempo", "/tabela-przeliczen-wynikow", "/katalog"]) {
      const e = entries.find((x) => x.url.endsWith(path));
      expect(e, path).toBeDefined();
      expect(e?.lastModified, path).toBeUndefined();
    }
  });

  it("nie ma jednej wspólnej daty na wszystkich adresach", () => {
    const dates = entries.map((e) => e.lastModified).filter(Boolean);
    expect(dates.length).toBeLessThan(entries.length / 2);
  });
});

describe("sitemap: lastmod of guides", () => {
  it("every /poradniki/<slug> has lastModified, hubs and calculators have none", () => {
    const entries = sitemap();
    const guides = entries.filter((e) => /\/poradniki\/[^/]+$/.test(e.url));
    expect(guides.length).toBeGreaterThanOrEqual(40);
    for (const g of guides) expect(g.lastModified, g.url).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const e of entries.filter((x) => /\/(poradniki|kalkulatory|narzedzia)$|\/kalkulatory\/[^/]+$/.test(x.url))) {
      expect(e.lastModified, e.url).toBeUndefined();
    }
  });
});

describe("sitemap: lastmod of city pages", () => {
  it("a city page has lastModified only when verifiedAt is set (no invented dates)", async () => {
    const { readCityPages } = await import("@/lib/city-catalog-files");
    const cities = readCityPages();
    expect(cities.length).toBeGreaterThan(0);
    const entries = sitemap();
    for (const c of cities) {
      const e = entries.find((x) => x.url.endsWith(`/bieganie/${c.slug}`));
      expect(e, c.slug).toBeDefined();
      if (c.verifiedAt) expect(e?.lastModified, c.slug).toBe(c.verifiedAt);
      else expect(e?.lastModified, c.slug).toBeUndefined();
    }
  });
});
