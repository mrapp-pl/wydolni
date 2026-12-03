import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { paceBandScenarios, raceDistanceKm } from "@wydolni/core/calculators";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/jak-czytac-opaske-tempa", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/jak-czytac-opaske-tempa$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("shows two band tables whose finish times come from core", () => {
    const half = paceBandScenarios({ distanceKm: raceDistanceKm("hm"), goalSeconds: 105 * 60 });
    const marathon = paceBandScenarios({ distanceKm: raceDistanceKm("marathon"), goalSeconds: 240 * 60 });
    expect(text).toContain("1:45:00");
    expect(text).toContain("4:00:00");
    for (const s of [...half, ...marathon]) expect(text).toContain(s.points[s.points.length - 1]!.label);
    expect(text).toContain("o 3%");
    expect(text).toContain("o 7%");
    expect(text).not.toMatch(/\{\w+\}|NaN|--:--|:60/);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<table/g)).toHaveLength(2);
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
    expect(urls).toContain("/poradniki/jak-czytac-opaske-tempa");
    expect(GUIDES.map((g) => g.slug)).toContain("jak-czytac-opaske-tempa");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links.length).toBeGreaterThanOrEqual(4);
    for (const href of links) expect(urls, href).toContain(href);
  });
});
