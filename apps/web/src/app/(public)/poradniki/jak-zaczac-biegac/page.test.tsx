import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import Page, { metadata, MODIFIED, WEEKS } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/jak-zaczac-biegac", () => {
  it("ma tytuł ≤ 55 znaków, opis ≤ 160 znaków, canonical i og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(55);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/jak-zaczac-biegac$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("łączy się z /postanowienie i wyzwaniem miesięcznym oraz ma frazę noworoczną (#1179)", () => {
    expect(html).toContain('href="/postanowienie"');
    expect(html).toContain('href="/kalkulatory/wyzwanie-miesieczne"');
    expect(String(metadata.title)).toMatch(/stycznia/i);
    expect(String(metadata.description)).toMatch(/noworoczne/i);
  });

  it("ma jeden h1 i tabelę czterech tygodni", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<table/g)).toHaveLength(1);
    expect(WEEKS).toHaveLength(4);
  });

  it("ma zastrzeżenie i nie zawiera porad medycznych, diet ani cen", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).toContain("skonsultuj się z lekarzem");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|dawkowan|kalori|odchudz|\d+\s?zł/i);
    expect(text).not.toContain("NaN");
  });

  it("ma JSON-LD Article z dateModified, FAQPage i BreadcrumbList", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("jest w sitemap i linkuje do wyzwania, marszobiegu i planów (wszystkie linki w sitemap)", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/jak-zaczac-biegac");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    for (const l of ["/kalkulatory/wyzwanie-4-tygodnie", "/narzedzia/marszobieg", "/plany"]) expect(links).toContain(l);
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });
});
