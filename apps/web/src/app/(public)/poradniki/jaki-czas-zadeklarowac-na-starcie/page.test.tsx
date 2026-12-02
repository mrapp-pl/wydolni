import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED, netRows, predictRows } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/jaki-czas-zadeklarowac-na-starcie", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/jaki-czas-zadeklarowac-na-starcie$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("shows two tables computed by core: result predictions and net time for a half marathon", () => {
    const rows = [...html.matchAll(/<tbody>([\s\S]*?)<\/tbody>/g)].map((m) => m[1]!.match(/<tr/g)!.length);
    expect(rows).toEqual([3, 3]);
    expect(text).toContain("1:55:00");
    expect(text).toContain("półmaraton");
    expect(text).not.toMatch(/\{\w+\}|NaN|--:--|:60/);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<caption/g)).toHaveLength(2);
  });

  it("computes the example values with core helpers", () => {
    const [fiveToTen] = predictRows();
    expect(fiveToTen!.to).toBe("10 km");
    expect(fiveToTen!.fast < fiveToTen!.slow).toBe(true);
    const net = netRows();
    expect(net.map((r) => r.net)).toEqual(["1:54:40", "1:54:15", "1:53:30"]);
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
    expect(urls).toContain("/poradniki/jaki-czas-zadeklarowac-na-starcie");
    expect(GUIDES.map((g) => g.slug)).toContain("jaki-czas-zadeklarowac-na-starcie");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links.length).toBeGreaterThanOrEqual(4);
    for (const href of links) expect(urls, href).toContain(href);
  });
});
