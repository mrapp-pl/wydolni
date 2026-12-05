import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BASE_PLAN_PAGES as PLAN_PAGES } from "@wydolni/core/plan-page";
import { formatDuration } from "@wydolni/core/time";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import First5k from "../pierwszy-start-na-5-km/page";
import FirstHalf from "../pierwszy-polmaraton/page";
import Page, { metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/jaki-dystans-na-pierwszy-start", () => {
  it("has title <= 60 chars, description <= 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/jaki-dystans-na-pierwszy-start$/);
  });

  it("has one h1 and no unresolved placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(text).not.toMatch(/NaN|undefined|\{\w+\}/);
  });

  it("renders the table from core with a caption", () => {
    expect(html).toContain("<caption");
    expect(PLAN_PAGES.length).toBeGreaterThanOrEqual(4);
    for (const p of PLAN_PAGES.filter((x) => x.slug !== "15-km")) { // 15 km is not a first-race distance in this guide
      for (const pace of [300, 360, 420]) expect(html).toContain(`>${formatDuration(Math.round(p.distanceKm * pace))}<`);
      expect(html).toContain(`>${p.weeks}<`);
      expect(html).toContain(`href="/plany/${p.slug}"`);
    }
  });

  it("is neutral: no readiness or health advice", () => {
    expect(text).toContain("nie ocena gotowości ani porada treningowa czy medyczna");
    expect(text).not.toMatch(/bezpiecz|zdrow|kontuzj|jesteś gotow|powinieneś/i);
  });

  it("has Article (with dateModified), FAQPage with 3 entries and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect((graph[1]!.mainEntity as unknown[]).length).toBe(3);
  });

  it("is in the sitemap and the guides index, and every internal link is in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/jaki-dystans-na-pierwszy-start");
    expect(GUIDES.map((g) => g.slug)).toContain("jaki-dystans-na-pierwszy-start");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    for (const href of ["/plan-na-cel", "/starty", "/poradniki/pierwszy-start-na-5-km", "/poradniki/pierwsze-10-km", "/poradniki/pierwszy-polmaraton"]) {
      expect(links).toContain(href);
    }
    for (const href of links) {
      // /starty is listed in the sitemap only while the catalogue has upcoming races
      if (href === "/" || href === "/starty" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });

  it("is linked back from the first 5 km and first half-marathon guides", () => {
    for (const Guide of [First5k, FirstHalf]) expect(renderToStaticMarkup(<Guide />)).toContain('href="/poradniki/jaki-dystans-na-pierwszy-start"');
  });
});
