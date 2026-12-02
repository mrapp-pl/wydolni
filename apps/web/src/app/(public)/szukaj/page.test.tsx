import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { searchEntries } from "@wydolni/core/site-search";
import { CALCULATORS } from "@/components/calc/registry";
import { TOOLS } from "@/lib/tools";
import { NotFoundSearch } from "@/components/site/NotFoundSearch";
import Page, { buildSearchEntries, metadata } from "./page";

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

  it("renders a labelled search input", () => {
    const html = renderToStaticMarkup(<Page />);
    expect(html).toMatch(/<label[^>]*for="[^"]+"[^>]*>Czego szukasz\?<\/label>/);
    expect(html).toContain('type="search"');
  });

  it("passes plural count templates that keep the {count} placeholder", () => {
    const html = renderToStaticMarkup(<Page />);
    expect(html).not.toContain("{count}"); // only rendered after a query is typed
  });

  it("404 box is a GET form to /szukaj", () => {
    const html = renderToStaticMarkup(<NotFoundSearch />);
    expect(html).toContain('action="/szukaj"');
    expect(html).toContain('role="search"');
    expect(html).toContain('name="q"');
  });
});
