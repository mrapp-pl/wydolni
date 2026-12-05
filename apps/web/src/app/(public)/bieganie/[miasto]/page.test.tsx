import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readCityPages } from "@/lib/city-catalog-files";
import Page from "./page";

async function render(slug: string) {
  return renderToStaticMarkup(await Page({ params: Promise.resolve({ miasto: slug }) }));
}

describe("/bieganie/[miasto] — article template", () => {
  it("renders every city with one h1, the hub in the breadcrumb and one next-step card", async () => {
    const cities = readCityPages();
    expect(cities.length).toBeGreaterThan(0);
    for (const c of cities) {
      const html = await render(c.slug);
      expect(html.match(/<h1/g)).toHaveLength(1);
      expect(html).toContain('href="/bieganie"');
      expect(html).toContain("BreadcrumbList");
      expect(html.match(/Następny krok/g)).toHaveLength(1);
    }
  });

  it("keeps sources and the other cities in the DOM, inside disclosures", async () => {
    const cities = readCityPages();
    const city = cities[0];
    const html = await render(city.slug);
    for (const s of city.sources) expect(html).toContain(s.url);
    for (const other of cities.filter((c) => c.slug !== city.slug)) expect(html).toContain(`href="/bieganie/${other.slug}"`);
    expect((html.match(/<details/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});
