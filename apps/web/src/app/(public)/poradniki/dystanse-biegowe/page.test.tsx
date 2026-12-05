import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { DISTANCE_KM } from "@wydolni/core/paces";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED, SECTIONS } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/dystanse-biegowe", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars and canonical", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/dystanse-biegowe$/);
  });

  it("has one h1, a table with 8 distances and no unfilled placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(SECTIONS).toHaveLength(4);
    expect(html.match(/<tbody>[\s\S]*<\/tbody>/)![0].match(/<tr/g)).toHaveLength(8);
    expect(text).not.toMatch(/\{\w+\}|NaN|undefined/);
  });

  it("generates the table from core distances", () => {
    expect(text).toContain("42,195");
    expect(text).toContain("21,0975");
    expect(DISTANCE_KM.marathon).toBe(42.195);
    expect(text).toContain("105,5");
    expect(text).toContain("12,5");
  });

  it("is informational: disclaimer, no medical advice", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|kalori|odchudz/i);
  });

  it("has Article (with dateModified), FAQPage and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("is in the sitemap and hub; has at least 6 outgoing links, all in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/dystanse-biegowe");
    expect(GUIDES.map((g) => g.slug)).toContain("dystanse-biegowe");
    const links = [...new Set((html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next")))];
    expect(links.length).toBeGreaterThanOrEqual(6);
    for (const l of ["/tabela-tempa/maraton", "/tabela-tempa/polmaraton", "/tempo", "/slownik/maraton"]) expect(links).toContain(l);
    for (const href of links) expect(urls, href).toContain(href);
  });
});
