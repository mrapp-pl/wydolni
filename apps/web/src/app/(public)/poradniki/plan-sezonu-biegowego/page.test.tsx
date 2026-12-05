import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { MIN_WEEKS_BETWEEN_A, seasonLoad } from "@wydolni/core/season";
import { TAPER_SHARES } from "@wydolni/core/taper";
import { GUIDES } from "../page";
import Page, { EXAMPLE_RACES, exampleRows, metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/plan-sezonu-biegowego", () => {
  it("has title ≤ 60 chars, description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/plan-sezonu-biegowego$/);
  });

  it("has one h1 and no unresolved placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(text).not.toMatch(/NaN|undefined|\{\w+\}/);
  });

  it("has the medical disclaimer and gives no medical or diet advice, brands or prices", () => {
    expect(text).toContain("nie porada medyczna ani dietetyczna");
    expect(text).not.toMatch(/\d+\s?(kcal|kg|mg)|\d+\s?zł|dawk|lek |suplement|odchudz|spalanie tłuszczu/i);
  });

  it("has Article (with dateModified), FAQPage with 3 entries and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect((graph[1]!.mainEntity as unknown[]).length).toBe(3);
  });

  it("is in the sitemap and the guides index, and every internal link is in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/plan-sezonu-biegowego");
    expect(GUIDES.map((g) => g.slug)).toContain("plan-sezonu-biegowego");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    for (const href of ["/narzedzia/kalendarz-biegowy", "/narzedzia/planer-wydarzenia", "/starty", "/poradniki/tapering-przed-maratonem", "/poradniki/regeneracja-po-zawodach"]) {
      expect(links).toContain(href);
    }
    for (const href of links) {
      if (href === "/" || href === "/starty" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });

  it("every number in the text comes from core (min gap, taper shares, example weeks)", () => {
    expect(text).toContain(`co najmniej ${MIN_WEEKS_BETWEEN_A} tygodni`);
    expect(text).toContain(`${Math.round(TAPER_SHARES[0] * 100)}% i ${Math.round(TAPER_SHARES[1] * 100)}%`);
    expect(text).toContain(`tygodniu startu ${Math.round(TAPER_SHARES[2] * 100)}%`);
    const rows = exampleRows();
    expect(rows.length).toBe(seasonLoad(EXAMPLE_RACES).length);
    expect(rows.length).toBeGreaterThan(5);
    for (const r of rows) {
      const [y, m, d] = r.weekStart.split("-");
      expect(text).toContain(`Tydzień od ${d}.${m}.${y}: ${r.percent}% objętości`);
    }
    expect(text).not.toMatch(/\{\w+\}/);
  });

  it("the example matches the long-standing season rules (A taper 80/60/40, B week 70)", () => {
    const pct = Object.fromEntries(exampleRows().map((r) => [r.weekStart, r.percent]));
    expect(pct["2027-04-12"]).toBe(60);
    expect(pct["2027-04-19"]).toBe(40);
    expect(pct["2027-03-08"]).toBe(70);
  });
});
