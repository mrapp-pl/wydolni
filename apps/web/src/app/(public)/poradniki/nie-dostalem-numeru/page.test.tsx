import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED, SECTIONS } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/nie-dostalem-numeru", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/nie-dostalem-numeru$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1 and four steps", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(SECTIONS).toHaveLength(4);
  });

  it("has a disclaimer, no prices, no medical or dietary advice, no named organisers", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|dawkowan|kalori|odchudz|\d+\s?(zł|PLN)/i);
    expect(text).not.toMatch(/maraton warszawski|orlen|wings for life|poznań maraton|cracovia/i);
    expect(text).not.toContain("NaN");
  });

  it("has Article (with dateModified), FAQPage and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("is in the sitemap and the hub and links /starty, /plan-na-cel and /slownik", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/nie-dostalem-numeru");
    expect(GUIDES.map((g) => g.slug)).toContain("nie-dostalem-numeru");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    for (const must of ["/starty", "/plan-na-cel", "/slownik"]) expect(links).toContain(must);
    // /starty enters the sitemap only when the catalogue has upcoming races, so it is exempt here.
    for (const href of links.filter((h) => h !== "/starty")) expect(urls, href).toContain(href);
  });
});
