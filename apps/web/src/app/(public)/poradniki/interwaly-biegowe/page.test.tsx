import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { lapTimeSeconds } from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import sitemap from "@/app/sitemap";
import Page, { metadata, MODIFIED, PACES_SEC_PER_KM, setRows, SETS, TABLE_SEGMENTS_M, timeRows } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/interwaly-biegowe", () => {
  it("ma własny tytuł (≤ 60 zn.), opis ≤ 160 znaków, canonical i og:image", () => {
    expect(String(metadata.title)).toContain("nterwały");
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/interwaly-biegowe$/);
    expect(metadata.openGraph?.images).toBeTruthy();
  });

  it("ma jeden h1, cztery zestawy i tabelę czasów", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<table/g)).toHaveLength(2);
    expect(setRows()).toHaveLength(4);
    expect(setRows().map((r) => r.km)).toEqual(["1,6", "2,4", "5", "4,8"]);
  });

  it("czasy odcinków zgadzają się z lapTimeSeconds z core", () => {
    const rows = timeRows();
    PACES_SEC_PER_KM.forEach((pace, i) => {
      TABLE_SEGMENTS_M.forEach((m, j) => {
        expect(rows[i]!.times[j]).toBe(formatDuration(lapTimeSeconds(pace, m)!));
      });
    });
    expect(rows[0]!.times[1]).toBe("2:24"); // 6:00/km × 400 m
    expect(text).not.toMatch(/:60\b|NaN|--:--/);
    expect(SETS.every((s) => s.reps > 0 && s.meters > 0)).toBe(true);
  });

  it("nie zawiera porad medycznych („leczy”, „zapobiega”), diet, cen ani dat imprez", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).not.toMatch(/leczy|zapobiega|diagnoz|leczeni|suplement|dawkowan|kalori|nawodnien|żel|przeciwbólow|\d+\s?zł|\d{1,2}\.\d{2}\.20\d{2}/i);
  });

  it("ma JSON-LD Article z dateModified, FAQPage i BreadcrumbList", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect(MODIFIED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("jest w sitemap, linkuje do stopera interwałów i ≥ 5 stron, a linki są w sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/interwaly-biegowe");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    expect(links).toContain("/narzedzia/stoper-interwalow");
    expect(links.length).toBeGreaterThanOrEqual(5);
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });

  it("opis przerwy nie przeczy tabeli (przerwa nie „równa czasowi odcinka”)", () => {
    expect(text).not.toContain("o czasie zbliżonym do czasu odcinka");
    expect(text).toContain("ok. 200 m");
  });
});
