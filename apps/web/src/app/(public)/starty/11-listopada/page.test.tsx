import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: () => undefined }));
const catalog = vi.hoisted(() => ({ races: [] as unknown[] }));
vi.mock("@/lib/race-catalog-files", () => ({ readRaceCatalog: () => catalog.races }));
vi.mock("@wydolni/core/local-day", () => ({ localDay: () => "2027-04-10" }));

import { generateMetadata } from "./page";
import { SeasonRacesPage } from "@/components/race/SeasonRacesPage";

const render = async () => renderToStaticMarkup(await SeasonRacesPage({ id: "11-listopada" }));

const SEASON_DATE = "2027-11-11";
const race = (id: string, date: string, checkedAt = "2027-04-01") => ({
  id,
  name: `Bieg ${id}`,
  city: "Gdynia",
  date,
  distancesKm: [5, 10],
  sourceUrl: "https://example.org/start",
  checkedAt,
});

describe("/starty/11-listopada", () => {
  beforeEach(() => {
    catalog.races = [];
  });

  it("empty season: message, submit button and noindex", async () => {
    const html = await render();
    expect(html).toContain("Dodaj start");
    expect(html).not.toMatch(/<ol class="[^"]*max-w-prose/); // the race list (breadcrumbs are an <ol> too)
    expect(html).toContain("aria-current=\"page\"");
    expect((await generateMetadata()).robots).toEqual({ index: false, follow: true });
  });

  it("list: only races in the window with fresh data, linked, indexable", async () => {
    catalog.races = [race("in", SEASON_DATE), race("out", "2027-07-01"), race("old", SEASON_DATE, "2026-01-01")];
    const html = await render();
    expect(html).toContain("Bieg in");
    expect(html).not.toContain("Bieg out");
    expect(html).not.toContain("Bieg old");
    expect(html).toContain('href="/starty/in"');
    expect(html).toContain('href="/starty"');
    expect(html).toContain("ItemList");
    expect((await generateMetadata()).robots).toBeUndefined();
  });
});
