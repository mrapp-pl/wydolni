import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { taperPlan } from "@wydolni/core/taper";
import sitemap from "@/app/sitemap";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

describe("/poradniki/tapering-przed-maratonem", () => {
  it("ma własny tytuł, opis i canonical na siebie", () => {
    expect(String(metadata.title)).toContain("Tapering");
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(200);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/tapering-przed-maratonem$/);
  });

  it("ma jeden h1 i liczby przykładu z core (80/60/40% szczytu)", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    for (const w of taperPlan(60, 3, "B").weeks) expect(text).toContain(`${w.km} km`);
    expect(taperPlan(60, 3, "B").weeks.map((w) => w.km)).toEqual([48, 36, 24]);
  });

  it("ma zastrzeżenie, źródła i nie wchodzi w porady medyczne", () => {
    expect(text).toContain("nie porada medyczna");
    expect(text).toContain("Bosquet");
    expect(text).not.toMatch(/diagnoz|leczeni|dawkowan|suplement|lek na|schudniesz/i);
  });

  it("ma JSON-LD Article, FAQPage i BreadcrumbList", () => {
    const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
    const types = (JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as { "@type": string }[]).map((n) => n["@type"]);
    expect(types).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
  });

  it("jest w sitemap, a jej linki wewnętrzne też", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/tapering-przed-maratonem");
    for (const href of html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? []) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });
});
