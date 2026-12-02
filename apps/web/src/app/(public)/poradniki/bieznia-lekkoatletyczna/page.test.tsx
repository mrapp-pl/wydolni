import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED, lapRows } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/bieznia-lekkoatletyczna", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/bieznia-lekkoatletyczna$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1 and a lap table computed with core helpers", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<table/g)).toHaveLength(1);
    expect(html).toContain("<caption");
    const rows = lapRows();
    expect(rows).toHaveLength(6);
    expect(rows.find((r) => r[0].startsWith("1 km"))![1]).toBe("2,5");
    expect(rows.find((r) => r[0].startsWith("5 km"))![1]).toBe("12,5");
    expect(rows.find((r) => r[0].startsWith("10 km"))![1]).toBe("25,0");
    for (const [, laps] of rows) expect(laps).not.toMatch(/NaN|--/);
  });

  it("computes the 8 × 400 m example (3,2 km) and has no unfilled placeholders", () => {
    expect(text).toContain("8 × 400 m to łącznie 3,2 km biegu");
    expect(text).not.toMatch(/\{\w+\}|NaN/);
  });

  it("has a disclaimer and no medical, price or training-load claims", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|kalori|odchudz|\d+\s?zł/i);
  });

  it("has Article (with dateModified), FAQPage and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("is in the sitemap and the guides hub; links the calculators and the glossary", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/bieznia-lekkoatletyczna");
    expect(GUIDES.map((g) => g.slug)).toContain("bieznia-lekkoatletyczna");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links).toContain("/kalkulatory/okrazenia-biezni");
    expect(links).toContain("/slownik");
    for (const href of links) expect(urls, href).toContain(href);
  });
});
