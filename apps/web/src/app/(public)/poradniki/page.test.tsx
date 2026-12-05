import { readdirSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import sitemap from "@/app/sitemap";
import Page, { GUIDES, metadata } from "./page";
import { groupGuides, GROUP_VISIBLE, START_HERE_SLUGS } from "./groups";

const html = renderToStaticMarkup(<Page />);

describe("/poradniki", () => {
  it("ma unikalny tytuł ≤ 60 znaków, opis do 160 znaków i canonical", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/poradniki$/);
  });

  it("wymienia każdy poradnik z katalogu stron — żaden nie jest pominięty", () => {
    const dirs = readdirSync(__dirname, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    expect(GUIDES.map((g) => g.slug).sort()).toEqual(dirs.sort());
    for (const g of GUIDES) {
      expect(g.title.length).toBeGreaterThan(10);
      expect(g.description.length).toBeGreaterThan(40);
      expect(html).toContain(`href="/poradniki/${g.slug}"`);
    }
  });

  it("ma jeden h1, CollectionPage z ItemList i okruszki", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("CollectionPage");
    expect(html).toContain("ItemList");
    expect(html).toContain("BreadcrumbList");
  });

  it("jest w sitemap", async () => {
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/poradniki"))).toBe(true);
  });

  it("grupuje poradniki w działy bez gubienia i bez duplikatów", () => {
    const groups = groupGuides(GUIDES);
    const slugs = groups.flatMap((g) => g.items.map((i) => i.slug));
    expect(slugs.sort()).toEqual(GUIDES.map((g) => g.slug).sort());
    expect(new Set(slugs).size).toBe(slugs.length);
    // Nowy, jeszcze nieprzypisany poradnik ląduje w „Pozostałe”, a nie znika.
    const extra = groupGuides([...GUIDES, { slug: "nowy-poradnik" }]);
    expect(extra.at(-1)?.id).toBe("other");
    expect(extra.at(-1)?.items.map((i) => i.slug)).toContain("nowy-poradnik");
  });

  it("pokazuje działy jako jedną listę (bez drugiego spisu kafelków) w kolejności", () => {
    expect(html).not.toContain('href="#start"');
    expect(html).not.toContain('id="guides-topics"');
    expect(html.indexOf('id="guides-start"')).toBeLessThan(html.indexOf('id="guides-race"'));
  });

  it("ma rząd „Zacznij tutaj” z 4 kartami i opisy działów z licznikami w rozwinięciach", () => {
    expect(html).toContain('id="guides-start-here"');
    for (const slug of START_HERE_SLUGS) expect(GUIDES.map((g) => g.slug)).toContain(slug);
    const section = html.slice(html.indexOf('id="guides-race"'), html.indexOf('id="guides-training"'));
    expect(section.replace(/<[^>]+>|<!-- -->/g, "")).toMatch(/Pokaż poradniki \(\d+\)/);
  });

  it("karty „Zacznij tutaj” mają własne jednozdaniowe korzyści zamiast opisu SEO", () => {
    const section = html.slice(html.indexOf('id="guides-start-here"'), html.indexOf('id="guides-list"')).replace(/\u00a0/g, " ");
    for (const slug of START_HERE_SLUGS) {
      const benefit = tc(`guides.hub.startHereBenefits.${slug}`);
      expect(benefit).not.toBe(`guides.hub.startHereBenefits.${slug}`);
      expect(benefit.length).toBeLessThanOrEqual(60);
      expect(section).toContain(benefit);
      expect(section).not.toContain(GUIDES.find((g) => g.slug === slug)?.description ?? "?");
    }
  });

  it("zwija każdy dział i nadmiarowe poradniki działu, nadal w HTML", () => {
    const groups = groupGuides(GUIDES);
    const race = groups.find((g) => g.id === "race");
    expect(race?.items.length).toBeGreaterThan(GROUP_VISIBLE);
    expect(html.match(/<details/g)?.length).toBeGreaterThanOrEqual(groups.length + 1);
    expect(html).not.toMatch(/<details[^>]*open/);
    const listStart = html.indexOf('id="guides-list"');
    for (const g of groups.flatMap((x) => x.items)) {
      const at = html.indexOf(`href="/poradniki/${g.slug}"`, listStart);
      expect(at).toBeGreaterThan(html.indexOf("<details", listStart));
    }
  });
});
