import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: () => undefined }));
vi.mock("@/lib/race-catalog-files", () => ({
  readRaceCatalog: () => [
    {
      id: "polmaraton-test",
      name: "Półmaraton Testowy",
      city: "Warszawa",
      date: "2099-04-04",
      distancesKm: [21.0975],
      sourceUrl: "https://example.org/start",
      checkedAt: "2026-11-30",
    },
  ],
}));

import { t } from "@wydolni/ui-tokens/i18n";
import RacePage from "./page";

async function render() {
  return renderToStaticMarkup(await RacePage({ params: Promise.resolve({ slug: "polmaraton-test" }) }));
}

describe("/starty/[slug] — page chrome", () => {
  it("shows the visible breadcrumb trail to the hub", async () => {
    const html = await render();
    expect(html).toContain(`aria-label="${t("calc.common.crumbsLabel")}"`);
    expect(html).toContain('href="/starty"');
  });

  it("keeps key facts and the organiser link visible, and verification notes under a disclosure", async () => {
    const html = await render();
    const card = html.slice(0, html.indexOf("<details"));
    expect(card).toContain(t("starty.detail.when"));
    expect(card).toContain("https://example.org/start");
    expect(card).not.toContain(t("starty.detail.verify"));
    expect(html).toContain(t("starty.detail.verifyTitle"));
    expect(html).toContain(t("starty.detail.verify"));
  });
});
