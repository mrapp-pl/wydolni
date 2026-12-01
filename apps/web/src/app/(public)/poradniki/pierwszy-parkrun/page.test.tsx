import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import Page, { metadata, MODIFIED, parkrunRows, SECTIONS } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/pierwszy-parkrun", () => {
  it("ma tytuł ≤ 60 znaków, opis ≤ 160 znaków, canonical i og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/pierwszy-parkrun$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("ma jeden h1, cztery sekcje i tabelę czasów liczoną z core", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(SECTIONS).toHaveLength(4);
    expect(html.match(/<table/g)).toHaveLength(1);
    const rows = parkrunRows();
    expect(rows[0]).toEqual(["20:00", "4:00"]);
    expect(rows[1]).toEqual(["25:00", "5:00"]);
    expect(rows[2]).toEqual(["30:00", "6:00"]);
    for (const [, pace] of rows) expect(pace).not.toMatch(/:60$|--/);
  });

  it("ma zastrzeżenie, nie zawiera porad medycznych, cen ani NaN", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|dawkowan|kalori|odchudz|\d+\s?zł/i);
    expect(text).not.toContain("NaN");
  });

  it("ma JSON-LD Article z dateModified, FAQPage i BreadcrumbList", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("jest w sitemap i ma ≥ 4 linki wewnętrzne, wszystkie w sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/pierwszy-parkrun");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links.length).toBeGreaterThanOrEqual(4);
    for (const href of links) expect(urls, href).toContain(href);
  });
});
