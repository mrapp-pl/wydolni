import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CATALOG, ALL_PHASES, LEVELS } from "@wydolni/core/catalog";
import { CATEGORY_ORDER, FEATURED_UNIT_CODES } from "./catalog";
import { CatalogBrowser } from "./CatalogBrowser";

describe("CatalogBrowser", () => {
  const html = renderToStaticMarkup(<CatalogBrowser />);

  it("renders the full list in the static HTML", () => {
    for (const unit of CATALOG) expect(html).toContain(`>${unit.code}</span>`);
  });

  it("offers category, phase and level as radio chip groups (no select)", () => {
    expect(html).not.toContain("<select");
    expect(html.match(/<fieldset/g)).toHaveLength(3);
    const radios = html.match(/type="radio"/g)?.length ?? 0;
    expect(radios).toBeGreaterThanOrEqual(3 + ALL_PHASES.length + LEVELS.length);
  });

  it("groups units by category in disclosures, first open, all links in the DOM", () => {
    expect(html.match(/<details/g)?.length).toBe(CATEGORY_ORDER.length + 1);
    expect(html.match(/<details[^>]*open/g)).toHaveLength(1);
    for (const unit of CATALOG) expect(html).toContain(`href="/katalog/${unit.code.toLowerCase()}"`);
  });

  it("shows one featured unit per core category before the groups, and every featured code exists", () => {
    const featured = FEATURED_UNIT_CODES.map((c) => CATALOG.find((u) => u.code === c));
    expect(featured.every(Boolean)).toBe(true);
    expect(new Set(featured.map((u) => u!.category)).size).toBe(FEATURED_UNIT_CODES.length);
    expect(html.indexOf('id="catalog-featured"')).toBeGreaterThan(-1);
    expect(html.indexOf('id="catalog-featured"')).toBeLessThan(html.indexOf('href="/katalog/e2"'));
  });
});
