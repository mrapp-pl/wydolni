import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: () => undefined }));
const catalog = vi.hoisted(() => ({ races: [] as unknown[] }));
vi.mock("@/lib/race-catalog-files", () => ({ readRaceCatalog: () => catalog.races }));
vi.mock("@wydolni/core/local-day", () => ({ localDay: () => "2026-12-05" }));

import { generateMetadata as sylwesterMeta } from "./page";
import { generateMetadata as mikolajkiMeta } from "../mikolajki/page";
import { SeasonRacesPage } from "@/components/race/SeasonRacesPage";

const race = (id: string, date: string) => ({ id, name: `Bieg ${id}`, city: "Gdynia", date, distancesKm: [5], sourceUrl: "https://example.org/start", checkedAt: "2026-11-20" });

describe("December season hubs", () => {
  beforeEach(() => {
    catalog.races = [];
  });

  it("empty: submit button, no list, noindex, and the sibling hub is linked", async () => {
    const html = renderToStaticMarkup(await SeasonRacesPage({ id: "sylwester" }));
    expect(html).toContain("Dodaj start");
    expect(html).toContain('href="/starty/mikolajki"');
    expect((await sylwesterMeta()).robots).toEqual({ index: false, follow: true });
    expect((await mikolajkiMeta()).robots).toEqual({ index: false, follow: true });
  });

  it("lists only races inside each window", async () => {
    catalog.races = [race("sylw", "2026-12-31"), race("mikol", "2026-12-06"), race("other", "2026-12-15")];
    const sylw = renderToStaticMarkup(await SeasonRacesPage({ id: "sylwester" }));
    expect(sylw).toContain("Bieg sylw");
    expect(sylw).not.toContain("Bieg mikol");
    expect(sylw).not.toContain("Bieg other");
    expect(sylw).toContain("ItemList");
    const mikol = renderToStaticMarkup(await SeasonRacesPage({ id: "mikolajki" }));
    expect(mikol).toContain("Bieg mikol");
    expect(mikol).toContain('href="/starty/sylwester"');
    expect((await sylwesterMeta()).robots).toBeUndefined();
  });
});
