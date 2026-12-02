import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { slopePaceTable } from "@wydolni/core/treadmill";
import { formatPace } from "@wydolni/core/time";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import TrailGuide from "../trasa-biegu-gorskiego/page";
import Page, { metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/bieganie-pod-gore", () => {
  it("has title <= 60 chars, description <= 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/bieganie-pod-gore$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1 and no unresolved placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(text).not.toMatch(/NaN|undefined|\{\w+\}/);
  });

  it("renders the table from core with a caption", () => {
    expect(html).toContain("<caption");
    const rows = slopePaceTable(360);
    expect(rows.length).toBeGreaterThan(3);
    for (const r of rows) expect(html).toContain(`>${formatPace(r.paceSecPerKm)}<`);
  });

  it("states it is an estimate and makes no health claims", () => {
    expect(text).toContain("nie pomiar i nie porada treningowa ani medyczna");
    expect(text).not.toMatch(/bezpiecz|zdrow|kontuzj|wychłodz/i);
  });

  it("cites the grade-cost source", () => {
    expect(text).toContain("Minetti");
    expect(text).toContain("Journal of Applied Physiology");
  });

  it("has Article (with dateModified), FAQPage with 3 entries and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect((graph[1]!.mainEntity as unknown[]).length).toBe(3);
  });

  it("is in the sitemap and the guides index, and every internal link is in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/bieganie-pod-gore");
    expect(GUIDES.map((g) => g.slug)).toContain("bieganie-pod-gore");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    expect(links).toContain("/kalkulatory/tempo-na-podbiegach");
    expect(links).toContain("/narzedzia/tempo-na-trasie");
    expect(links).toContain("/kalkulatory/km-effort-trail");
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });

  it("is linked back from the mountain-route guide", () => {
    expect(renderToStaticMarkup(<TrailGuide />)).toContain('href="/poradniki/bieganie-pod-gore"');
  });
});
