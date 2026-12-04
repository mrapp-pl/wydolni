import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: () => undefined }));
const catalog = vi.hoisted(() => ({ races: [] as unknown[] }));
vi.mock("@/lib/race-catalog-files", () => ({ readRaceCatalog: () => catalog.races }));
vi.mock("@wydolni/core/local-day", () => ({ localDay: () => "2026-12-01" }));

import RacePage from "./page";

const race = (distancesKm: number[]) => ({
  id: "bieg-testowy",
  name: "Bieg testowy",
  city: "Gdynia",
  date: "2027-03-14",
  distancesKm,
  sourceUrl: "https://example.org/start",
  checkedAt: "2026-11-30",
});

const render = async () => renderToStaticMarkup(await RacePage({ params: Promise.resolve({ slug: "bieg-testowy" }) }));

describe("/starty/[slug] tool links", () => {
  beforeEach(() => {
    catalog.races = [];
  });

  it("known distance: links to goal page, pace table and cut-off calculator", async () => {
    catalog.races = [race([21.0975])];
    const html = await render();
    expect(html).toContain("Zaplanuj tempo na ten start");
    expect(html).toMatch(/href="\/tempo\/polmaraton-\d-\d\d"/);
    expect(html).toContain('href="/tabela-tempa/polmaraton"');
    expect(html).toContain('href="/kalkulatory/limit-czasowy"');
  });

  it("unknown distance: no block", async () => {
    catalog.races = [race([7.5])];
    const html = await render();
    expect(html).not.toContain("Zaplanuj tempo na ten start");
    expect(html).not.toContain('href="/kalkulatory/limit-czasowy"');
  });
});
