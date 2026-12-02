import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { daylightForDay, formatClockMinutes } from "@wydolni/core/daylight";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import WinterGuide from "../ubior-na-bieganie-zima/page";
import Page, { daylightExample, EXAMPLE_DATE, metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/bieganie-po-zmroku", () => {
  it("has title ≤ 60 chars, description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/bieganie-po-zmroku$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1 and no unresolved placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(text).not.toMatch(/NaN|undefined|\{\w+\}/);
  });

  it("quotes the sunset from the core daylight module (Warsaw, shortest day)", () => {
    const day = daylightForDay("warszawa", EXAMPLE_DATE)!;
    const sunset = formatClockMinutes(day.sunset);
    expect(daylightExample().sunset).toBe(sunset);
    expect(text).toContain(sunset);
    expect(JSON.stringify(graph[1])).toContain(sunset);
  });

  it("has the disclaimer and no medical claims, brands or prices", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/odmroz|hipotermi|leczy|zapobiega|diagnoz|suplement|\d+\s?zł|garmin|petzl|decathlon/i);
  });

  it("has Article (with dateModified), FAQPage and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect((graph[1]!.mainEntity as unknown[]).length).toBe(3);
  });

  it("is in the sitemap and the guides index, and every internal link is in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/bieganie-po-zmroku");
    expect(GUIDES.map((g) => g.slug)).toContain("bieganie-po-zmroku");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    expect(links).toContain("/kalkulatory/swiatlo-dzienne-bieg");
    expect(links).toContain("/poradniki/ubior-na-bieganie-zima");
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });

  it("is linked back from the winter clothing guide", () => {
    expect(renderToStaticMarkup(<WinterGuide />)).toContain('href="/poradniki/bieganie-po-zmroku"');
  });
});
