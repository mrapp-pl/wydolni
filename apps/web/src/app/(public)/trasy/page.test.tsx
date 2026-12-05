import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/route-catalog-files", () => ({ readRouteCatalog: () => [] }));

import { t } from "@wydolni/ui-tokens/i18n";
import { ROADMAP } from "@wydolni/core/roadmap.data";
import RoadmapPage from "../roadmapa/page";
import RoutesPage, { generateMetadata } from "./page";

describe("/trasy empty state", () => {
  const html = renderToStaticMarkup(<RoutesPage />);

  it("renders without data, with the empty-state text and no free note (hub)", () => {
    expect(html).not.toContain(t("site.freeNote"));
    expect(html).toContain(t("trasy.empty"));
  });

  it("shows a breadcrumb trail and useful next steps while empty", () => {
    expect(html).toContain(`aria-label="${t("trasy.crumbsLabel")}"`);
    for (const href of ["/poradniki/jak-zmierzyc-trase-biegowa", "/poradniki/profil-wysokosciowy-trasy", "/kalkulatory/korekta-trasy"]) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it("stays noindex while the catalogue is empty", () => {
    expect(generateMetadata().robots).toEqual({ index: false, follow: true });
  });

  it("links to the roadmap idea and offers no route-submission template", () => {
    expect(html).toContain('href="/roadmapa#roadmap-item-trasy-od-biegaczy"');
    expect(html).not.toContain("issues/new");
    expect(html).not.toContain("template=");
  });

  it("the roadmap anchor exists on /roadmapa", () => {
    expect(ROADMAP.some((i) => i.id === "trasy-od-biegaczy")).toBe(true);
    expect(renderToStaticMarkup(<RoadmapPage />)).toContain('id="roadmap-item-trasy-od-biegaczy"');
  });
});
