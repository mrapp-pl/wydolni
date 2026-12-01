import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { outfitFor } from "@wydolni/core/outfit";
import sitemap from "@/app/sitemap";
import Page, { faqOutfit, metadata, MODIFIED, outfitRows, TABLE_TEMPS_C, windExample } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/ubior-na-bieganie-zima", () => {
  it("ma tytuł ≤ 60 znaków, opis ≤ 160 znaków, canonical i og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/ubior-na-bieganie-zima$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("ma jeden h1 i tabelę z sześcioma różnymi ubiorami z core", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<table/g)).toHaveLength(1);
    const rows = outfitRows();
    expect(rows).toHaveLength(TABLE_TEMPS_C.length);
    expect(new Set(rows.map((r) => r.top + r.bottom)).size).toBe(6);
    rows.forEach((r) => expect(r.top).toBe(outfitFor({ tempC: r.tempC, windKmh: 0, rain: "none" })!.top.join(", ")));
  });

  it("przykład z wiatrem pochodzi z core (0 °C, 20 km/h → ok. −5,9 °C)", () => {
    const w = windExample();
    expect(w.feels).toBeLessThan(-4);
    expect(text).toContain(String(w.feels).replace("-", "−").replace(".", ","));
    expect(text).not.toMatch(/NaN|undefined|\{\w+\}/);
  });

  it("odpowiedzi FAQ o ubiorze zgadzają się z outfitFor (0 °C bez wiatru i z wiatrem 15 km/h)", () => {
    const f = faqOutfit();
    const calm = outfitFor({ tempC: 0, windKmh: 0, rain: "none" })!;
    expect(f.calm).toContain(calm.top[0]);
    expect(f.calm).toContain(calm.bottom[0]);
    expect(text).toContain(f.calm);
    expect(text).toContain(f.windy);
    expect(text).not.toMatch(/jak na ok\. 10 °C|wystarczy czapka z daszkiem/);
    expect(graph[1]!.mainEntity).toBeTruthy();
    expect(JSON.stringify(graph[1])).not.toMatch(/\{\w+\}/);
  });

  it("ma zastrzeżenie i nie zawiera twierdzeń medycznych ani cen", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/odmroz|hipotermi|leczy|zapobiega|diagnoz|suplement|\d+\s?zł/i);
  });

  it("ma JSON-LD Article z dateModified, FAQPage i BreadcrumbList", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("jest w sitemap, linkuje do kalkulatora ubioru, a wszystkie linki są w sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/ubior-na-bieganie-zima");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    expect(links).toContain("/kalkulatory/co-zalozyc-na-bieg");
    expect(links.length).toBeGreaterThanOrEqual(4);
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });
});
