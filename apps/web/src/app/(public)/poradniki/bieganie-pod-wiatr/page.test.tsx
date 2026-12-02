import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { windPaceTable } from "@wydolni/core/wind-pace";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import StartGuide from "../jak-zaczac-biegac/page";
import Page, { metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/bieganie-pod-wiatr", () => {
  it("has title <= 60 chars, description <= 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/bieganie-pod-wiatr$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1 and no unresolved placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(text).not.toMatch(/NaN|undefined|\{\w+\}/);
  });

  it("renders the table from core: every computed pace appears, with a caption", () => {
    expect(html).toContain("<caption");
    for (const r of windPaceTable()) for (const c of r.cells) for (const v of [c.head, c.tail]) expect(html).toContain(`>${v}<`);
  });

  it("states it is an estimate and makes no health or safety claims", () => {
    expect(text).toContain("nie pomiar i nie porada treningowa ani medyczna");
    expect(text).not.toMatch(/bezpiecz|niebezpiecz|zdrow|kontuzj|wychłodz|hipotermi/i);
  });

  it("has Article (with dateModified), FAQPage with 3 entries and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect((graph[1]!.mainEntity as unknown[]).length).toBe(3);
  });

  it("is in the sitemap and the guides index, and every internal link is in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/bieganie-pod-wiatr");
    expect(GUIDES.map((g) => g.slug)).toContain("bieganie-pod-wiatr");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    expect(links).toContain("/kalkulatory/tempo-na-wietrze");
    expect(links).toContain("/kalkulatory/tempo-upal");
    expect(links).toContain("/poradniki/jak-zaczac-biegac");
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });

  it("is linked back from the first-run guide", () => {
    expect(renderToStaticMarkup(<StartGuide />)).toContain('href="/poradniki/bieganie-pod-wiatr"');
  });
});
