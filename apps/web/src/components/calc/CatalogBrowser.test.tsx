import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CATALOG, ALL_PHASES, LEVELS } from "@wydolni/core/catalog";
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
});
