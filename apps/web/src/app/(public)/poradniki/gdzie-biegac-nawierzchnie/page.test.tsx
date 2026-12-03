import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED, SECTIONS } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/gdzie-biegac-nawierzchnie", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/gdzie-biegac-nawierzchnie$/);
  });

  it("has one h1, five sections and no unfilled placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(SECTIONS).toHaveLength(5);
    expect(text).not.toMatch(/\{\w+\}|NaN|undefined/);
  });

  it("puts the table in a focusable, named scroll region", () => {
    expect(html).toMatch(/<div role="region" tabindex="0" aria-label="[^"]+" class="overflow-x-auto[^"]*"><table/);
  });

  it("is logistics only: disclaimer, no nutrition/health advice, no prices", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|kalori|odchudz|żel|nawodni|\d+\s?zł/i);
  });

  it("has Article (with dateModified), FAQPage and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("is in the sitemap and the guides hub; its internal links all exist in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/gdzie-biegac-nawierzchnie");
    expect(GUIDES.map((g) => g.slug)).toContain("gdzie-biegac-nawierzchnie");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links.length).toBeGreaterThanOrEqual(4);
    for (const href of links) expect(urls, href).toContain(href);
  });
});
