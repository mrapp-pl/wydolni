import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DISTANCE_KM } from "@wydolni/core/paces";
import { predictRace } from "@wydolni/core/predict";
import { formatDuration } from "@wydolni/core/time";
import sitemap from "@/app/sitemap";
import Page, { GOAL_SECONDS, halfRows, metadata, MODIFIED, negativeRows, splitRows, TEN_K_SECONDS } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/pierwszy-polmaraton", () => {
  it("ma własny tytuł (≤ 60 zn.), opis ≤ 160 znaków, canonical i og:image", () => {
    expect(String(metadata.title)).toContain("półmaraton");
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/pierwszy-polmaraton$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("ma jeden h1 i trzy tabele", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<table/g)).toHaveLength(3);
  });

  it("przedziały półmaratonu zgadzają się z predictRace z core", () => {
    const rows = halfRows();
    expect(rows).toHaveLength(TEN_K_SECONDS.length);
    TEN_K_SECONDS.forEach((s, i) => {
      const p = predictRace(s, DISTANCE_KM["10k"], DISTANCE_KM.hm)!;
      expect(rows[i]!.range).toBe(`${formatDuration(Math.round(p.range.fast))} – ${formatDuration(Math.round(p.range.slow))}`);
      expect(text).toContain(rows[i]!.range);
    });
  });

  it("międzyczasy kończą się celem, a tempo nie ma „:60”", () => {
    const rows = splitRows();
    expect(rows).toHaveLength(GOAL_SECONDS.length);
    rows.forEach((r, i) => {
      expect(r.points).toHaveLength(5);
      expect(r.points[4]).toBe(formatDuration(GOAL_SECONDS[i]!));
    });
    expect(text).not.toMatch(/:60\b/);
    expect(negativeRows().at(-1)!.elapsed).toBe("2:00:00");
  });

  it("nie zawiera porad medycznych, żywieniowych, cen ani dat konkretnych imprez", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/diagnoz|leczeni|suplement|dawkowan|kalori|nawodnien|żel|przeciwbólow|\d+\s?zł|\d{1,2}\.\d{2}\.20\d{2}/i);
  });

  it("ma JSON-LD Article z dateModified, FAQPage i BreadcrumbList", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect(MODIFIED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("jest w sitemap, linkuje do ≥ 5 narzędzi i planu na cel, a linki są w sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/pierwszy-polmaraton");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    expect(links.filter((h) => h.startsWith("/kalkulatory") || h.startsWith("/narzedzia")).length).toBeGreaterThanOrEqual(5);
    expect(links).toContain("/plan-na-cel");
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });
});
