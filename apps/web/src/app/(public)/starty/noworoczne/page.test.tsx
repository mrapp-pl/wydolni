import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: () => undefined }));
const catalog = vi.hoisted(() => ({ races: [] as unknown[] }));
vi.mock("@/lib/race-catalog-files", () => ({ readRaceCatalog: () => catalog.races }));
vi.mock("@wydolni/core/local-day", () => ({ localDay: () => "2026-12-01" }));

import Page, { generateMetadata } from "./page";

const race = (id: string, date: string, checkedAt = "2026-11-30") => ({
  id,
  name: `Bieg ${id}`,
  city: "Gdynia",
  date,
  distancesKm: [5, 10],
  sourceUrl: "https://example.org/start",
  checkedAt,
});

const render = async () => renderToStaticMarkup(await Page());

describe("/starty/noworoczne", () => {
  beforeEach(() => {
    catalog.races = [];
  });

  it("pusty stan: komunikat, przycisk zgłoszenia i noindex", async () => {
    const html = await render();
    expect(html).toContain("Biegi noworoczne 2027");
    expect(html).toContain("1–10 stycznia 2027");
    expect(html).toContain("Dodaj start");
    expect((await generateMetadata()).robots).toEqual({ index: false, follow: true });
    expect(html).not.toMatch(/<ol class="[^"]*max-w-prose/); // the race list (breadcrumbs are an <ol> too)
    expect(html).toContain("aria-current=\"page\"");
  });

  it("lista: tylko starty 1–10.01 ze świeżą datą, wg daty, z kartą startu i ItemList", async () => {
    catalog.races = [race("b", "2027-01-05"), race("a", "2027-01-01"), race("out", "2027-01-11"), race("old", "2027-01-02", "2026-06-01")];
    const html = await render();
    expect(html.indexOf("Bieg a")).toBeLessThan(html.indexOf("Bieg b"));
    expect(html).not.toContain("Bieg out");
    expect(html).not.toContain("Bieg old");
    expect(html).toContain('href="/starty/a"');
    expect(html).toContain("Dodaj do kalendarza (.ics)");
    expect(html).toContain("ItemList");
    expect((await generateMetadata()).robots).toBeUndefined();
  });
});
