import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatDecimal } from "@wydolni/core/calculators";
import { shoeCostTable } from "@wydolni/core/shoe-cost";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import ShoesGuide from "../jak-wybrac-buty-biegowe/page";
import Page, { metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/koszt-butow-na-kilometr", () => {
  it("has title <= 60 chars, description <= 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/koszt-butow-na-kilometr$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1 and no unresolved placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(text).not.toMatch(/NaN|undefined|\{\w+\}/);
  });

  it("renders the table from core with a caption", () => {
    expect(html).toContain("<caption");
    const rows = shoeCostTable();
    expect(rows.length).toBeGreaterThan(3);
    for (const r of rows) for (const v of r.zlPerKm) expect(html).toContain(`>${formatDecimal(v, 2)}<`);
  });

  it("states lifespan is an assumption, with no health claims or brands", () => {
    expect(text).toContain("nie pomiar i nie porada zakupowa, treningowa ani medyczna");
    expect(text).toContain("przebieg to tylko szacunek");
    expect(text).not.toMatch(/bezpiecz|zdrow|kontuzj|Nike|Adidas|Asics|Hoka|Brooks|Saucony/i);
  });

  it("has Article (with dateModified), FAQPage with 3 entries and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect((graph[1]!.mainEntity as unknown[]).length).toBe(3);
  });

  it("is in the sitemap and the guides index, and every internal link is in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/koszt-butow-na-kilometr");
    expect(GUIDES.map((g) => g.slug)).toContain("koszt-butow-na-kilometr");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    expect(links).toContain("/kalkulatory/koszt-kilometra-butow");
    expect(links).toContain("/kalkulatory/przebieg-butow");
    expect(links).toContain("/poradniki/jak-wybrac-buty-biegowe");
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });

  it("is linked back from the shoes guide", () => {
    expect(renderToStaticMarkup(<ShoesGuide />)).toContain('href="/poradniki/koszt-butow-na-kilometr"');
  });
});
