import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatDecimal } from "@wydolni/core/calculators";
import { watchDistanceTable } from "@wydolni/core/watch-pace";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", () => {
  it("has title <= 60 chars, description <= 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(50);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/dlaczego-zegarek-pokazuje-wiecej-km$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1 and no unresolved placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(text).not.toMatch(/NaN|undefined|\{\w+\}/);
  });

  it("renders the table from core and the worked example (1,0% overshoot, 5:41 vs 5:38)", () => {
    expect(html).toContain("<caption");
    for (const r of watchDistanceTable()) for (const km of r.watchKm) expect(html).toContain(`>${formatDecimal(km, 2)}<`);
    expect(text).toContain("42,6 km zamiast 42,195 km");
    expect(text).toContain("ok. 1,0%");
    expect(text).toContain("5:41 na km");
    expect(text).toContain("5:38 na km");
  });

  it("states it is general information and gives no medical or training advice", () => {
    expect(text).toContain("nie pomiar ani porada treningowa");
    expect(text).not.toMatch(/zdrow|kontuzj|bezpiecz|lekarz/i);
  });

  it("has Article (with dateModified), FAQPage with 3 entries and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect((graph[1]!.mainEntity as unknown[]).length).toBe(3);
  });

  it("is in the sitemap and the guides index, and every internal link is in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/dlaczego-zegarek-pokazuje-wiecej-km");
    expect(GUIDES.map((g) => g.slug)).toContain("dlaczego-zegarek-pokazuje-wiecej-km");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    expect(links).toContain("/kalkulatory/tempo-na-zegarku-gps");
    expect(links).toContain("/poradniki/jak-czytac-wyniki-zawodow");
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });
});
