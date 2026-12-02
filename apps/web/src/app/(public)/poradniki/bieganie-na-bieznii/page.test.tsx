import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDES } from "../page";
import Page, { metadata, MODIFIED, SECTIONS, speedRows } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/bieganie-na-bieznii", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/bieganie-na-bieznii$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("has one h1, two sections and a speed/pace table computed with core helpers", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(SECTIONS).toHaveLength(2);
    expect(html.match(/<table/g)).toHaveLength(1);
    const rows = speedRows();
    expect(rows).toHaveLength(9);
    expect(rows[0]).toEqual(["8", "7:30"]);
    expect(rows.find((r) => r[0] === "10")).toEqual(["10", "6:00"]);
    expect(rows.find((r) => r[0] === "12")).toEqual(["12", "5:00"]);
    expect(rows.find((r) => r[0] === "11")).toEqual(["11", "5:27"]);
    for (const [, pace] of rows) expect(pace).not.toMatch(/:60$|--|NaN/);
  });

  it("has a disclaimer, cites the incline source, no medical claims or prices", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).toContain("Jonesa i Dousta (1996");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|dawkowan|kalori|odchudz|\d+\s?zł/i);
    expect(text).not.toContain("NaN");
  });

  it("has Article (with dateModified), FAQPage and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("is in the sitemap and the guides hub; links the calculator and the glossary", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/bieganie-na-bieznii");
    expect(GUIDES.map((g) => g.slug)).toContain("bieganie-na-bieznii");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links).toContain("/kalkulatory/nachylenie-biezni");
    expect(links).toContain("/slownik");
    for (const href of links) expect(urls, href).toContain(href);
  });
});
