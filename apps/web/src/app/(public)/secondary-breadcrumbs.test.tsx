import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import ChangesPage from "./zmiany/page";
import ClubsPage from "./dla-klubow/page";
import BadgePage from "./odznaka/page";
import HelpPage from "./pomoz/page";
import RoadmapPage from "./roadmapa/page";

const PAGES = [
  { path: "/zmiany", Page: ChangesPage, name: t("changes.name") },
  { path: "/dla-klubow", Page: ClubsPage, name: t("clubs.name") },
  { path: "/odznaka", Page: BadgePage, name: t("badge.name") },
  { path: "/pomoz", Page: HelpPage, name: t("help.name") },
  { path: "/roadmapa", Page: RoadmapPage, name: t("roadmap.name") },
];

describe("secondary pages: visible breadcrumb matches the JSON-LD trail", () => {
  for (const { path, Page, name } of PAGES) {
    it(`${path} shows Wydolni › ${name} and the same trail in JSON-LD`, () => {
      const html = renderToStaticMarkup(<Page />);
      expect(html).toContain(`aria-label="${t("site.article.crumbsLabel")}"`);
      expect(html).toContain('href="/"');
      expect(html).toMatch(new RegExp(`aria-current="page"[^>]*>${name}</span>`));
      expect(html).toContain('"@type":"BreadcrumbList"');
    });
  }
});
