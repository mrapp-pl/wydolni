import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED, SECTIONS } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/jak-zmierzyc-trase-biegowa", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/jak-zmierzyc-trase-biegowa$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1, four sections and no unfilled placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(SECTIONS).toHaveLength(4);
    expect(text).not.toMatch(/\{\w+\}|NaN|undefined/);
  });

  it("is general information: disclaimer, no health advice, no prices, no commercial map named", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|kalori|odchudz|strava|google|garmin|komoot|\d+\s?zł/i);
  });

  it("has Article (with dateModified), FAQPage and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("is in the sitemap and the guides hub; links tools and /starty, all in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/jak-zmierzyc-trase-biegowa");
    expect(GUIDES.map((g) => g.slug)).toContain("jak-zmierzyc-trase-biegowa");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    for (const l of ["/trasy", "/kalkulatory/ile-petli", "/kalkulatory/korekta-trasy"]) expect(links).toContain(l);
    // /trasy enters the sitemap only when the route catalogue is not empty, so it is exempt here.
    for (const href of links.filter((h) => h !== "/trasy")) expect(urls, href).toContain(href);
  });
});
