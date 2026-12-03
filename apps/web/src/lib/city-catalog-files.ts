// Strony miast (#507): pliki content/miasta/<slug>.json czytane przy budowie. Tylko serwer.
// Błędny plik nie wywraca strony — jest pomijany (test w CI wskazuje go z nazwy).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findCityPage, parseCityPage, type CityPage } from "@wydolni/core/city-pages";
import { contentPaths } from "@wydolni/agents/repo";

/** Wszystkie poprawne miasta, posortowane po nazwie (polska kolejność); nazwa pliku musi równać się `slug`. */
export function readCityPages(dir = join(contentPaths().root, "miasta")): CityPage[] {
  let names: string[];
  try {
    names = readdirSync(dir).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return [];
  }
  const cities: CityPage[] = [];
  for (const name of names) {
    try {
      const parsed = parseCityPage(JSON.parse(readFileSync(join(dir, name), "utf8")));
      if (parsed.ok && `${parsed.city.slug}.json` === name) cities.push(parsed.city);
    } catch {
      // niepoprawny JSON — pomijamy
    }
  }
  return cities.sort((a, b) => a.name.localeCompare(b.name, "pl"));
}

export const getCityPage = (slug: string, dir?: string): CityPage | undefined => findCityPage(readCityPages(dir), slug);
