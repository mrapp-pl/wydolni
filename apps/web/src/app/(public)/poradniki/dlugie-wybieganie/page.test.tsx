import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { exampleRows, metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/dlugie-wybieganie", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/dlugie-wybieganie$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("shows a table computed by core for 20, 30, 40 and 50 km weeks", () => {
    expect(exampleRows()).toEqual([
      { weekly: "20", range: "5–7", other: "14" },
      { weekly: "30", range: "7,5–10,5", other: "21" },
      { weekly: "40", range: "10–14", other: "28" },
      { weekly: "50", range: "12,5–17,5", other: "35" },
    ]);
    expect(text).not.toMatch(/\{\w+\}|NaN|--:--|:60/);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<caption/g)).toHaveLength(1);
    expect(html.match(/<tbody>[\s\S]*?<\/tbody>/)![0].match(/<tr/g)).toHaveLength(4);
  });

  it("has a disclaimer and no medical claims, prices or good/bad judgements", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|kalori|odchudz|\d+\s?zł|najlepszy wariant/i);
  });

  it("has Article (with dateModified), FAQPage and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("is in the sitemap and the guides hub; has at least 4 internal links, all of them sitemap URLs", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/dlugie-wybieganie");
    expect(GUIDES.map((g) => g.slug)).toContain("dlugie-wybieganie");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links.length).toBeGreaterThanOrEqual(4);
    for (const href of links) expect(urls, href).toContain(href);
  });
});
