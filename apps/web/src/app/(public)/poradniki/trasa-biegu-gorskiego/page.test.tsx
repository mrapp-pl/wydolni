import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { kmEffort } from "@wydolni/core/calculators";
import sitemap from "@/app/sitemap";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

describe("/poradniki/trasa-biegu-gorskiego", () => {
  it("ma własny tytuł, opis i canonical na siebie", () => {
    expect(String(metadata.title)).toContain("D+");
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(200);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/trasa-biegu-gorskiego$/);
  });

  it("ma jeden h1 i liczby km-effort z core", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(kmEffort(100, 5000)!.effortKm).toBe(150);
    expect(text).toContain("150 km");
    expect(text).toContain("66 km");
  });

  it("ma zastrzeżenie, źródło i nie wchodzi w porady medyczne", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).toContain("Minetti");
    expect(text).not.toMatch(/diagnoz|leczeni|dawkowan|suplement|lek na|schudniesz/i);
  });

  it("ma JSON-LD Article, FAQPage i BreadcrumbList", () => {
    const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
    const types = (JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as { "@type": string }[]).map((n) => n["@type"]);
    expect(types).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
  });

  it("jest w sitemap, a jej linki wewnętrzne też", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/trasa-biegu-gorskiego");
    for (const href of html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });
});
