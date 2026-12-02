import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PLAN_PAGES } from "@wydolni/core/plan-page";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import PlansIndex from "../../plany/page";
import Page, { metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/ile-tygodni-przygotowan", () => {
  it("has title <= 60 chars, description <= 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/ile-tygodni-przygotowan$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1 and no unresolved placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(text).not.toMatch(/NaN|undefined|\{\w+\}/);
  });

  it("renders the table from core with a caption", () => {
    expect(html).toContain("<caption");
    for (const p of PLAN_PAGES) {
      expect(html).toContain(`>${p.weeks}<`);
      expect(html).toContain(`>${p.baseWeeklyKm}<`);
      expect(html).toContain(`href="/plany/${p.slug}"`);
    }
  });

  it("talks about the generator's plan length, never what the reader needs; no health advice", () => {
    expect(text).toContain("długości planów naszego generatora");
    expect(text).not.toMatch(/musisz|potrzebujesz co najmniej|bezpiecz|zdrow|kontuzj/i);
  });

  it("offers the race-date form behind a button (loaded on demand for the JS budget)", () => {
    expect(html).toContain("Wpisz datę startu");
    expect(html).toContain("<button");
  });

  it("has Article (with dateModified), FAQPage with 3 entries and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect((graph[1]!.mainEntity as unknown[]).length).toBe(3);
  });

  it("is in the sitemap and the guides index, and every internal link is in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/ile-tygodni-przygotowan");
    expect(GUIDES.map((g) => g.slug)).toContain("ile-tygodni-przygotowan");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    for (const href of ["/plan-na-cel", "/plany", "/starty", "/plany/maraton"]) expect(links).toContain(href);
    for (const href of links) {
      // /starty is listed in the sitemap only while the catalogue has upcoming races
      if (href === "/" || href === "/starty" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });

  it("is linked from /plany", () => {
    expect(renderToStaticMarkup(<PlansIndex />)).toContain('href="/poradniki/ile-tygodni-przygotowan"');
  });
});
