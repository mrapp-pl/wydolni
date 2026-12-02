import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/bieganie-w-upale", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/bieganie-w-upale$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has at least 600 words, one h1 and no placeholders", () => {
    expect(text.split(/\s+/).filter(Boolean).length).toBeGreaterThanOrEqual(600);
    expect(text).not.toMatch(/\{\w+\}|NaN|undefined/);
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("shows heat tables computed by core and links to the heat tool and two /tempo pages", () => {
    expect(html).toContain('href="/kalkulatory/tempo-upal"');
    expect(html).toContain('href="/tempo/10-km-50-min"');
    expect(html).toContain('href="/tempo/polmaraton-1-45"');
    expect(html.match(/<caption/g)).toHaveLength(2);
    expect(text).toContain("5:00");
    expect(text).not.toMatch(/--:--|:60/);
  });

  it("has a disclaimer and no medical claims, prices or good/bad judgements", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|kalori|odchudz|\d+\s?zł|najlepszy plan/i);
  });

  it("has Article (with dateModified), FAQPage and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("is in the sitemap and the guides hub; has at least 4 internal links, all of them sitemap URLs", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/bieganie-w-upale");
    expect(GUIDES.map((g) => g.slug)).toContain("bieganie-w-upale");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links.length).toBeGreaterThanOrEqual(4);
    for (const href of links) expect(urls, href).toContain(href);
  });
});
