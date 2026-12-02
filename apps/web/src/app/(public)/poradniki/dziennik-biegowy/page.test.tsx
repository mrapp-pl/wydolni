import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED, SECTIONS } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/dziennik-biegowy", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/dziennik-biegowy$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1, five sections and no unfilled placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(SECTIONS).toHaveLength(5);
    expect(text).not.toMatch(/\{\w+\}|NaN|undefined/);
  });

  it("has a disclaimer and no medical, diet or product claims, no prices", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|kalori|odchudz|żel|nawodni|dieta|zalecam|polecam|\d+\s?zł/i);
  });

  it("has Article (with dateModified), FAQPage and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("is in the sitemap and the guides hub; links at least two calculators or guides and a glossary term, all in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/dziennik-biegowy");
    expect(GUIDES.map((g) => g.slug)).toContain("dziennik-biegowy");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links.filter((l) => l.startsWith("/kalkulatory/") || l.startsWith("/poradniki/")).length).toBeGreaterThanOrEqual(2);
    expect(links.some((l) => l.startsWith("/slownik"))).toBe(true);
    for (const href of links) expect(urls, href).toContain(href);
  });
});
