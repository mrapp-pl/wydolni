import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import Page, { metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/pierwszy-start-na-5-km", () => {
  it("ma własny tytuł, opis ≤ 160 znaków, canonical i og:image", () => {
    expect(String(metadata.title)).toContain("5 km");
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/pierwszy-start-na-5-km$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("ma jeden h1 i pięć wierszy checklisty", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<tbody[\s\S]*<\/tbody>/)?.[0].match(/<tr/g)).toHaveLength(5);
  });

  it("nie zawiera porad medycznych, diet, cen ani dat konkretnych imprez", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/diagnoz|leczeni|suplement|dawkowan|kalori|nawodnien|przeciwbólow|\d+\s?zł|\d{1,2}\.\d{2}\.20\d{2}/i);
  });

  it("ma JSON-LD Article z dateModified, FAQPage i BreadcrumbList", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect(MODIFIED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("jest w sitemap, a jej linki wewnętrzne też", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/pierwszy-start-na-5-km");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    expect(links.length).toBeGreaterThanOrEqual(5);
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });
});
