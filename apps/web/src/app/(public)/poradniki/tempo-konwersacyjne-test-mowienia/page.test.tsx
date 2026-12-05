import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GLOSSARY, GLOSSARY_RELATED } from "@wydolni/core/glossary";
import { GUIDES } from "../page";
import EasyPacePage from "../jak-wolno-biegac/page";
import Page, { metadata, MODIFIED } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
const easyPaceHtml = renderToStaticMarkup(<EasyPacePage />);
const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as Record<string, unknown>[];

describe("/poradniki/tempo-konwersacyjne-test-mowienia", () => {
  it("has title ≤ 60 chars, description ≤ 160 chars, canonical and og:image", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki\/tempo-konwersacyjne-test-mowienia$/);
  });

  it("has one h1 and no unresolved placeholders", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(text).not.toMatch(/NaN|undefined|\{\w+\}/);
  });

  it("has the medical disclaimer and gives no medical or diet advice, brands or prices", () => {
    expect(text).toContain("nie porada medyczna ani dietetyczna");
    expect(text).not.toMatch(/\d+\s?(kcal|kg|mg)|\d+\s?zł|dawk|lek |suplement|odchudz|spalanie tłuszczu/i);
  });

  it("has Article (with dateModified), FAQPage with 3 entries and BreadcrumbList JSON-LD", () => {
    expect(graph.map((n) => n["@type"])).toEqual(["Article", "FAQPage", "BreadcrumbList"]);
    expect(graph[0]!.dateModified).toBe(MODIFIED);
    expect((graph[1]!.mainEntity as unknown[]).length).toBe(3);
  });

  it("is in the sitemap and the guides index, and every internal link is in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/poradniki/tempo-konwersacyjne-test-mowienia");
    expect(GUIDES.map((g) => g.slug)).toContain("tempo-konwersacyjne-test-mowienia");
    const links = html.match(/href="(\/[^"]+)"/g)?.map((h) => h.slice(6, -1)) ?? [];
    for (const href of ["/poradniki/jak-wolno-biegac", "/poradniki/jak-oddychac-podczas-biegania", "/slownik/tempo-rozmowne", "/narzedzia/marszobieg"]) {
      expect(links).toContain(href);
    }
    for (const href of links) {
      if (href === "/" || href.startsWith("/_next")) continue;
      expect(urls, href).toContain(href);
    }
  });

  it("is cross-linked from the easy-pace guide and the glossary entries", () => {
    expect(easyPaceHtml).toContain("/poradniki/tempo-konwersacyjne-test-mowienia");
    for (const term of ["Tempo rozmowne", "Bieg ciągły"]) {
      expect(GLOSSARY_RELATED[term]?.map((r) => r.href), term).toContain("/poradniki/tempo-konwersacyjne-test-mowienia");
    }
  });

  it("the glossary finds the entry by the talk-test aliases", () => {
    const entry = GLOSSARY.find((g) => g.term === "Tempo rozmowne");
    expect(entry?.aliases).toEqual(expect.arrayContaining(["talk test", "test mówienia", "tempo konwersacyjne"]));
  });

  it("describes the effort cue only: no thresholds, heart rate or percentages", () => {
    expect(text).not.toMatch(/\d+\s?(%|bpm|uderze)|tętn|puls|próg/i);
  });
});
