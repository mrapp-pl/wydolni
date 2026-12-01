import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import Page, { metadata, MODIFIED, SECTIONS, WEEKS } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/pierwsze-10-km", () => {
  it("ma tytuł ≤ 55 znaków, opis ≤ 160 znaków, canonical i og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(55);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/pierwsze-10-km$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("ma jeden h1, pięć sekcji i tabelę ośmiu tygodni", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(SECTIONS).toHaveLength(5);
    expect(html.match(/<table/g)).toHaveLength(1);
    expect(WEEKS).toHaveLength(8);
  });

  it("ma zastrzeżenie i nie zawiera porad medycznych, diet ani cen", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|suplement|dawkowan|kalori|odchudz|\d+\s?zł/i);
    expect(text).not.toContain("NaN");
  });

  it("ma JSON-LD Article z dateModified, FAQPage i BreadcrumbList", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
  });

  it("jest w sitemap i ma ≥ 4 linki wewnętrzne (plan, tabela tempa, kalkulator), wszystkie w sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/pierwsze-10-km");
    const links = (html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []).filter((h) => h !== "/" && !h.startsWith("/_next"));
    expect(links.length).toBeGreaterThanOrEqual(4);
    for (const l of ["/plany/10-km", "/tabela-tempa/10-km", "/kalkulatory/tempo-na-10-km"]) expect(links).toContain(l);
    for (const href of links) expect(urls, href).toContain(href);
  });
});
