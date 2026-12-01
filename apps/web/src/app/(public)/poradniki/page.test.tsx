import { readdirSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import Page, { GUIDES, metadata } from "./page";

const html = renderToStaticMarkup(<Page />);

describe("/poradniki", () => {
  it("ma unikalny tytuł ≤ 60 znaków, opis do 160 znaków i canonical", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki$/);
  });

  it("wymienia każdy poradnik z katalogu stron — żaden nie jest pominięty", () => {
    const dirs = readdirSync(__dirname, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    expect(GUIDES.map((g) => g.slug).sort()).toEqual(dirs.sort());
    for (const g of GUIDES) {
      expect(g.title.length).toBeGreaterThan(10);
      expect(g.description.length).toBeGreaterThan(40);
      expect(html).toContain(`href="/poradniki/${g.slug}"`);
    }
  });

  it("ma jeden h1, CollectionPage z ItemList i okruszki", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("CollectionPage");
    expect(html).toContain("ItemList");
    expect(html).toContain("BreadcrumbList");
  });

  it("jest w sitemap", async () => {
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/poradniki"))).toBe(true);
  });
});
