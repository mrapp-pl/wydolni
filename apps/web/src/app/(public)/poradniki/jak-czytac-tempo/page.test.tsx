import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED, exampleSentences } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/jak-czytac-tempo", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/jak-czytac-tempo$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("computes the three examples with core helpers", () => {
    expect(exampleSentences()).toEqual([
      "Tempo 6:00 min/km to prędkość 10,0 km/h.",
      "Prędkość 12,0 km/h to tempo 5:00 min/km.",
      "Tempo 5:30 min/km na dystansie 10 km daje czas 55:00.",
    ]);
    expect(text).not.toMatch(/\{\w+\}|NaN|--:--/);
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("has a disclaimer and no medical claims, prices or good/bad pace judgements", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|kalori|odchudz|\d+\s?zł|dobre tempo|słabe tempo/i);
  });

  it("has Article (with dateModified), FAQPage and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("is in the sitemap and the guides hub; every internal link is a sitemap URL", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/jak-czytac-tempo");
    expect(GUIDES.map((g) => g.slug)).toContain("jak-czytac-tempo");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links).toContain("/tabela-tempa/km-h-na-min-km");
    for (const href of links) expect(urls, href).toContain(href);
  });
});
