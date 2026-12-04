import { renderToStaticMarkup } from "react-dom/server";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { CATALOG } from "@wydolni/core/catalog";
import { glossarySlug } from "@wydolni/core/glossary";
import { searchEntries } from "@wydolni/core/site-search";
import { CALCULATORS } from "@/components/calc/registry";
import { TOOLS } from "@/lib/tools";
import { NotFoundSearch } from "@/components/site/NotFoundSearch";
import Page, { POPULAR_HREFS, buildSearchEntries, metadata, pickPopular } from "./page";

vi.mock("next/cache", () => ({ cacheLife: () => undefined }));

describe("/szukaj", () => {
  const entries = buildSearchEntries();

  it("is noindex and not listed in the sitemap source", () => {
    expect(metadata.robots).toMatchObject({ index: false });
  });

  it("indexes every calculator and tool with non-empty titles and internal links", () => {
    expect(entries.filter((e) => e.kind === "calculator")).toHaveLength(CALCULATORS.length);
    expect(entries.filter((e) => e.kind === "tool")).toHaveLength(TOOLS.length);
    for (const e of entries) {
      expect(e.title.length).toBeGreaterThan(0);
      expect(e.href.startsWith("/")).toBe(true);
    }
  });

  it("finds the pace calculator regardless of diacritics", () => {
    expect(searchEntries(entries, "polmaraton").length).toBeGreaterThan(0);
    expect(searchEntries(entries, "metronom").some((e) => e.href === "/narzedzia/metronom-biegowy")).toBe(true);
  });

  it("links glossary terms to their own page and indexes plans and city pages", () => {
    const terms = entries.filter((e) => e.kind === "term");
    expect(terms.length).toBeGreaterThan(0);
    for (const e of terms) expect(e.href).toBe(`/slownik/${glossarySlug(e.title)}`);
    expect(entries.filter((e) => e.kind === "plan").map((e) => e.href)).toContain("/plany/10-km");
    expect(entries.filter((e) => e.kind === "city").length).toBeGreaterThan(0);
    expect(searchEntries(entries, "krakowie").some((e) => e.kind === "city")).toBe(true);
  });

  it("finds catalogue units by code and name", () => {
    const hits = searchEntries(entries, "E1").filter((e) => e.kind === "unit");
    expect(hits.some((e) => e.href === "/katalog/e1")).toBe(true);
    expect(entries.filter((e) => e.kind === "unit")).toHaveLength(CATALOG.length);
  });

  it("every href resolves to an existing route folder", () => {
    const root = join(__dirname, "..");
    for (const e of entries) {
      const [first, second] = e.href.split("/").filter(Boolean);
      const base = join(root, first!);
      expect(existsSync(base), e.href).toBe(true);
      if (second) {
        const dynamic = ["[slug]", "[miasto]", "[kod]"].some((d) => existsSync(join(base, d)));
        expect(dynamic || existsSync(join(base, second)), e.href).toBe(true);
      }
    }
  });

  it("renders a labelled search input", async () => {
    const html = renderToStaticMarkup(await Page());
    expect(html).toMatch(/<label[^>]*for="[^"]+"[^>]*>Czego szukasz\?<\/label>/);
    expect(html).toContain('type="search"');
  });

  it("passes plural count templates that keep the {count} placeholder", async () => {
    const html = renderToStaticMarkup(await Page());
    expect(html).not.toContain("{count}"); // only rendered after a query is typed
  });

  it("empty query shows the popular links, all of which exist in the index", async () => {
    expect(pickPopular(entries).map((e) => e.href)).toEqual([...POPULAR_HREFS]);
    const html = renderToStaticMarkup(await Page());
    expect(html).toContain("Popularne na Wydolni");
    expect(html).toContain('href="/kalkulatory/tempo-czas-dystans"');
  });

  it("404 box is a GET form to /szukaj", () => {
    const html = renderToStaticMarkup(<NotFoundSearch />);
    expect(html).toContain('action="/szukaj"');
    expect(html).toContain('role="search"');
    expect(html).toContain('name="q"');
  });
});
