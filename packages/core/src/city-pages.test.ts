import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { daylightCityById } from "./daylight";
import { CITY_PLACE_FEATURES, cityVerificationNote, findCityPage, parseCityPage, type CityPage } from "./city-pages";

const dir = join(__dirname, "../../../content/miasta");
const files = readdirSync(dir).filter((n) => n.endsWith(".json")).sort();
const cities: CityPage[] = files.map((n) => {
  const parsed = parseCityPage(JSON.parse(readFileSync(join(dir, n), "utf8")));
  return parsed.ok ? parsed.city : (undefined as never);
});

const valid = {
  slug: "przyklad",
  name: "Przykład",
  locative: "Przykładzie",
  intro: "Własny, krótki opis miasta dla biegacza.",
  places: [
    { name: "Park A", note: "Alejki na rozbieganie." },
    { name: "Park B", note: "Pętle na tempo." },
    { name: "Las C", note: "Ścieżki na wybieganie." },
  ],
  sources: [{ label: "Miasto — oficjalny serwis", url: "https://www.przyklad.pl/" }],
  verifiedAt: null,
};

describe("content/miasta (#507)", () => {
  it("każdy plik jest poprawny, a nazwa pliku równa się slug (komunikat wskazuje plik i pole)", () => {
    expect(files.length).toBeGreaterThanOrEqual(20);
    for (const n of files) {
      const parsed = parseCityPage(JSON.parse(readFileSync(join(dir, n), "utf8")));
      expect(parsed.ok ? [] : parsed.errors.map((e) => `${n}: ${e}`), n).toEqual([]);
      if (parsed.ok) expect(`${parsed.city.slug}.json`, n).toBe(n);
    }
  });
  it("ma miasta pilota i partie A–D z unikalnymi adresami", () => {
    const slugs = cities.map((c) => c.slug);
    expect(slugs).toEqual(
      expect.arrayContaining(["warszawa", "krakow", "wroclaw", "poznan", "torun", "gdynia", "opole", "kielce", "olsztyn", "zielona-gora", "gorzow-wielkopolski", "czestochowa", "radom"]),
    );
    expect(new Set(slugs).size).toBe(cities.length);
  });
  it("wstęp każdego miasta jest inny (bez cienkich szablonów)", () => {
    expect(new Set(cities.map((c) => c.intro)).size).toBe(cities.length);
  });
  it("miasta z danymi do kalkulatora światła dnia mają poprawny miejscownik", () => {
    const want: Record<string, string> = { gdansk: "Gdańsku", lodz: "Łodzi", katowice: "Katowicach", lublin: "Lublinie", szczecin: "Szczecinie", bydgoszcz: "Bydgoszczy", bialystok: "Białymstoku", rzeszow: "Rzeszowie", "zielona-gora": "Zielonej Górze", "gorzow-wielkopolski": "Gorzowie Wielkopolskim", czestochowa: "Częstochowie", radom: "Radomiu" };
    for (const [slug, locative] of Object.entries(want)) {
      expect(findCityPage(cities, slug)?.locative, slug).toBe(locative);
      if (slug !== "gorzow-wielkopolski" && slug !== "czestochowa" && slug !== "radom") expect(daylightCityById(slug), slug).toBeDefined();
    }
  });
  it("nieznany adres → undefined", () => expect(findCityPage(cities, "x")).toBeUndefined());
  it("zastrzeżenie zależy od weryfikacji", () => {
    const c = findCityPage(cities, "krakow")!;
    expect(cityVerificationNote({ ...c, verifiedAt: null })).toContain("bez ręcznej weryfikacji");
    expect(cityVerificationNote({ ...c, verifiedAt: "2026-12-01" })).toContain("2026-12-01");
  });
});

describe("parseCityPage", () => {
  it("przyjmuje poprawny wpis", () => expect(parseCityPage(valid)).toEqual({ ok: true, city: valid }));
  it("odrzuca nieznane pola, także zagnieżdżone", () => {
    const a = parseCityPage({ ...valid, phone: "x" });
    expect(!a.ok && a.errors.join()).toContain("nieznane pole „phone”");
    const b = parseCityPage({ ...valid, places: [{ name: "A", note: "b", extra: 1 }, ...valid.places] });
    expect(!b.ok && b.errors.join()).toContain("places[0]: nieznane pole „extra”");
  });
  it("odrzuca dane kontaktowe i adresy w tekście", () => {
    for (const intro of ["Pisz: jan@example.com", "Dzwoń 600 700 800", "Zobacz www.miasto.pl", "Zobacz https://x.pl/"]) {
      expect(parseCityPage({ ...valid, intro }).ok, intro).toBe(false);
    }
  });
  it("źródło: tylko strona główna https", () => {
    for (const url of ["http://www.a.pl/", "https://www.a.pl/podstrona", "https://a.pl/?q=1", "javascript:alert(1)", "https://u:p@a.pl/", ""]) {
      expect(parseCityPage({ ...valid, sources: [{ label: "L", url }] }).ok, url).toBe(false);
    }
  });
  it("wymaga 3 miejsc, poprawnego slug i verifiedAt (null albo data)", () => {
    expect(parseCityPage({ ...valid, places: valid.places.slice(0, 2) }).ok).toBe(false);
    expect(parseCityPage({ ...valid, slug: "Zły Slug" }).ok).toBe(false);
    expect(parseCityPage({ ...valid, verifiedAt: "2026-02-31" }).ok).toBe(false);
    expect(parseCityPage({ ...valid, verifiedAt: "2026-12-01" }).ok).toBe(true);
  });
  it("odrzuca nie-obiekty bez wyjątku", () => {
    for (const v of [null, undefined, 1, "x", []]) expect(parseCityPage(v).ok).toBe(false);
  });
});

describe("places[].features (#719)", () => {
  const withFeatures = (features: unknown) => parseCityPage({ ...valid, places: [{ ...valid.places[0], features }, ...valid.places.slice(1)] });

  it("plik bez pola features nadal przechodzi, a poprawne cechy są zachowane", () => {
    expect(parseCityPage(valid).ok).toBe(true);
    const r = withFeatures(["lit", "flat"]);
    expect(r.ok && r.city.places[0]?.features).toEqual(["lit", "flat"]);
  });

  it("nieznana cecha, duplikat, pusta lista i zły typ to błąd z polem", () => {
    for (const bad of [["rating-5"], ["lit", "lit"], [], "lit", [1]]) {
      const r = withFeatures(bad);
      expect(r.ok).toBe(false);
      expect(!r.ok && r.errors.join()).toContain("places[0].features");
    }
  });

  it("wszystkie wartości z listy są akceptowane, a pliki w content/miasta używają tylko jej", () => {
    expect(withFeatures([...CITY_PLACE_FEATURES]).ok).toBe(true);
    const tagged = cities.flatMap((c) => c.places).filter((p) => p.features);
    expect(tagged.length).toBeGreaterThanOrEqual(5);
  });
});
