import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { riegel } from "@wydolni/core/predict";
import { formatDuration } from "@wydolni/core/time";
import sitemap from "@/app/sitemap";
import Page, { BASES, metadata, MODIFIED, riegelRows } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/wzor-riegela", () => {
  it("ma tytuł ≤ 60 zn., opis 80–160 zn., canonical i og:image", () => {
    expect(String(metadata.title)).toContain("Riegela");
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/wzor-riegela$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("liczby w tabeli i w przykładzie pochodzą z riegel() z core", () => {
    const rows = riegelRows();
    BASES.forEach((b, i) => {
      expect(rows[i]!.half).toBe(formatDuration(Math.round(riegel(b.seconds, b.km, 21.0975)!)));
      expect(rows[i]!.marathon).toBe(formatDuration(Math.round(riegel(b.seconds, b.km, 42.195)!)));
    });
    // 10 km w 50:00 → ok. 1:50:xx w półmaratonie
    expect(rows[0]!.half).toMatch(/^1:50:\d\d$/);
    expect(text).toContain(rows[0]!.half);
    expect(text).toContain(rows[0]!.marathon);
    expect(text).not.toMatch(/:60\b|NaN|--:--/);
  });

  it("ma jeden h1 i jedną tabelę", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<table/g)).toHaveLength(1);
  });

  it("nie zawiera porad medycznych, diet, cen ani dat imprez", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|leczeni|suplement|dawkowan|kalori|nawodnien|żel|przeciwbólow|\d+\s?zł|\d{1,2}\.\d{2}\.20\d{2}/i);
  });

  it("ma JSON-LD Article z dateModified, FAQPage i BreadcrumbList", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect(MODIFIED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("jest w sitemap, linkuje do kalkulatora prognozy i ≥ 5 stron z sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/wzor-riegela");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    expect(links).toContain("/kalkulatory/prognoza-wyniku");
    expect(links.length).toBeGreaterThanOrEqual(5);
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });
});
