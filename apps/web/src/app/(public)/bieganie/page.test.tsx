import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { readCityPages } from "@/lib/city-catalog-files";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);

describe("/bieganie", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars and a canonical URL", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/bieganie$/);
  });

  it("links every city file, so a new city appears with no code change", () => {
    const cities = readCityPages();
    expect(cities.length).toBeGreaterThan(0);
    for (const c of cities) expect(html).toContain(`href="/bieganie/${c.slug}"`);
  });

  it("has one h1, a CollectionPage with an ItemList and breadcrumbs", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("CollectionPage");
    expect(html).toContain("ItemList");
    expect(html).toContain("BreadcrumbList");
  });

  it("is in the sitemap", () => {
    expect(sitemap().some((e) => e.url.endsWith("/bieganie"))).toBe(true);
  });
});
