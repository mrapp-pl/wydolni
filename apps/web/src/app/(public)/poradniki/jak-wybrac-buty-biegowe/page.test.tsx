import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import Page, { metadata, MODIFIED, SECTIONS } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/jak-wybrac-buty-biegowe", () => {
  it("ma tytuł ≤ 55 znaków, opis ≤ 160 znaków, canonical i og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(55);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/jak-wybrac-buty-biegowe$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("ma jeden h1 i pięć sekcji tematycznych", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(SECTIONS).toHaveLength(5);
  });

  it("ma zastrzeżenie, bez nazw handlowych, twierdzeń o kontuzjach i cen", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/nike|adidas|asics|hoka|brooks|saucony|puma|new balance|mizuno|salomon|on running|altra/i);
    expect(text).not.toMatch(/kontuzj|urazy|leczy|zapobiega|diagnoz|ortopedycz|\d+\s?zł/i);
    expect(text).not.toContain("NaN");
  });

  it("ma JSON-LD Article z dateModified, FAQPage i BreadcrumbList", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("jest w sitemap i ma ≥ 3 linki wewnętrzne, wszystkie w sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/jak-wybrac-buty-biegowe");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links.length).toBeGreaterThanOrEqual(3);
    for (const href of links) expect(urls, href).toContain(href);
  });
});
