import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: () => undefined }));
const catalog = vi.hoisted(() => ({ races: [] as unknown[] }));
vi.mock("@/lib/race-catalog-files", () => ({ readRaceCatalog: () => catalog.races }));

import Page from "./page";

const RACE = {
  id: "polmaraton-test",
  name: "Półmaraton Testowy",
  city: "Warszawa",
  date: "2099-04-04",
  distancesKm: [21.0975],
  sourceUrl: "https://example.org/start",
  checkedAt: "2026-11-30",
};

async function render() {
  return renderToStaticMarkup(await Page());
}

describe("/starty — akcja „Dodaj start”", () => {
  beforeEach(() => {
    catalog.races = [];
  });

  it("pusty katalog: przycisk w nowej karcie i informacja o koncie GitHub", async () => {
    const html = await render();
    expect(html).toMatch(/<a [^>]*rel="noopener noreferrer"[^>]*>Dodaj start/);
    expect(html).toContain('target="_blank"');
    expect(html).toContain("darmowego konta GitHub");
  });

  it("niepusta lista: akapit z linkiem i informacją o koncie GitHub", async () => {
    catalog.races = [RACE];
    const html = await render();
    expect(html).toContain("Półmaraton Testowy");
    expect(html).toContain("darmowego konta GitHub");
    expect(html.match(/Dodaj start/g)).toHaveLength(1);
  });
});

describe("/starty — grupowanie po miesiącach i wydruk", () => {
  it("nagłówek miesiąca nad startami, przycisk druku i arkusz A4", async () => {
    catalog.races = [RACE, { ...RACE, id: "bieg-maj", name: "Bieg Majowy", date: "2099-05-01" }];
    const html = await render();
    expect(html).toContain("kwiecień 2099");
    expect(html).toContain("maj 2099");
    expect(html).toContain("Drukuj listę startów");
    expect(html).toContain('class="print-sheet"');
    expect(html.indexOf("kwiecień 2099")).toBeLessThan(html.indexOf("Półmaraton Testowy"));
  });

  it("pusty katalog: bez przycisku druku", async () => {
    catalog.races = [];
    expect(await render()).not.toContain("Drukuj listę startów");
  });
});
