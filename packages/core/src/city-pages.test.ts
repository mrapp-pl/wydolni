import { describe, expect, it } from "vitest";
import { daylightCityById } from "./daylight";
import { CITY_PAGES, cityVerificationNote, getCityPage } from "./city-pages";

describe("city-pages (pilot #181)", () => {
  it("ma miasta pilota i partię D z unikalnymi adresami", () => {
    const slugs = CITY_PAGES.map((c) => c.slug);
    expect(slugs).toEqual(expect.arrayContaining(["warszawa", "krakow", "wroclaw", "poznan", "torun"]));
    expect(slugs).toEqual(expect.arrayContaining(["gdynia", "opole", "kielce", "olsztyn"]));
    expect(slugs).toEqual(expect.arrayContaining(["zielona-gora", "gorzow-wielkopolski", "czestochowa", "radom"]));
    expect(new Set(CITY_PAGES.map((c) => c.slug)).size).toBe(CITY_PAGES.length);
  });
  it("każde miasto ma własny tekst, miejsca i oficjalne źródła https", () => {
    for (const c of CITY_PAGES) {
      expect(c.intro.length).toBeGreaterThan(80);
      expect(c.places.length).toBeGreaterThanOrEqual(3);
      expect(c.sources.length).toBeGreaterThanOrEqual(1);
      for (const s of c.sources) expect(s.url).toMatch(/^https:\/\/[^/]+\/$/);
      expect(c.verifiedAt === null || /^\d{4}-\d{2}-\d{2}$/.test(c.verifiedAt)).toBe(true);
    }
  });
  it("wstęp każdego miasta jest inny (bez cienkich szablonów)", () => {
    expect(new Set(CITY_PAGES.map((c) => c.intro)).size).toBe(CITY_PAGES.length);
  });
  it("zastrzeżenie zależy od weryfikacji", () => {
    const c = getCityPage("krakow")!;
    expect(cityVerificationNote(c)).toContain("bez ręcznej weryfikacji");
    expect(cityVerificationNote({ ...c, verifiedAt: "2026-12-01" })).toContain("2026-12-01");
  });
  it("partia D: odmiana w miejscowniku i brak daty weryfikacji", () => {
    const want: Record<string, string> = {
      "zielona-gora": "Zielonej Górze",
      "gorzow-wielkopolski": "Gorzowie Wielkopolskim",
      czestochowa: "Częstochowie",
      radom: "Radomiu",
    };
    for (const [slug, locative] of Object.entries(want)) {
      const c = getCityPage(slug);
      expect(c?.locative, slug).toBe(locative);
      expect(c?.verifiedAt, slug).toBeNull();
      expect(c?.places.length, slug).toBeGreaterThanOrEqual(3);
    }
  });
  it("partie A i B: miasta z danymi do kalkulatora światła dnia i poprawny miejscownik", () => {
    const want: Record<string, string> = {
      gdansk: "Gdańsku",
      lodz: "Łodzi",
      katowice: "Katowicach",
      lublin: "Lublinie",
      szczecin: "Szczecinie",
      bydgoszcz: "Bydgoszczy",
      bialystok: "Białymstoku",
      rzeszow: "Rzeszowie",
    };
    for (const [slug, locative] of Object.entries(want)) {
      const c = getCityPage(slug);
      expect(c?.locative, slug).toBe(locative);
      expect(c?.verifiedAt, slug).toBeNull();
      expect(daylightCityById(slug), slug).toBeDefined();
    }
  });
  it("nieznany adres → undefined", () => expect(getCityPage("x")).toBeUndefined());
});
