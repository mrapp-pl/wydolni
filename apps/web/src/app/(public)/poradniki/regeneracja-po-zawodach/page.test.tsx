import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { recoveryAfterRace } from "@wydolni/core/generator";
import sitemap from "@/app/sitemap";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

describe("/poradniki/regeneracja-po-zawodach", () => {
  it("ma własny tytuł, opis i canonical na siebie", () => {
    expect(String(metadata.title)).toContain("Regeneracja");
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/regeneracja-po-zawodach$/);
  });

  it("ma jeden h1 i odstępy zgodne z regułami core", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(recoveryAfterRace(42.195)).toEqual({ min: 42, max: 56 });
    expect(text).toContain("42–56 dni");
    expect(text).toContain("21–28 dni");
    expect(text).toContain("10–14 dni");
  });

  it("ma zastrzeżenie, kieruje do lekarza i nie wchodzi w diagnozy ani dietę", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).toContain("lekarz");
    expect(text).not.toMatch(/diagnoz|leczeni|suplement|dawkowan|kalori|nawodnien|przeciwbólow/i);
  });

  it("ma JSON-LD Article, FAQPage i BreadcrumbList", () => {
    const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
    const types = (JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as { "@type": string }[]).map((n) => n["@type"]);
    expect(types).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
  });

  it("jest w sitemap, a jej linki wewnętrzne też", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/regeneracja-po-zawodach");
    for (const href of html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });
});
