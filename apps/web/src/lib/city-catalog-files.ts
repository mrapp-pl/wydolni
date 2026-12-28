// City pages (#507): content/miasta/<slug>.json, bundled at build time (see catalog-files.test.ts for why not node:fs).
// Server only. A file that fails validation is skipped here; the core test in CI names it.
import { findCityPage, parseCityPage, type CityPage } from "@wydolni/core/city-pages";
import { fileStem, type CatalogFiles } from "./catalog-files";

const FILES: CatalogFiles = import.meta.glob("../../../../content/miasta/*.json", { eager: true, import: "default" });

/** All valid cities sorted by name (Polish order); the file name must equal `slug`. */
export function readCityPages(files: CatalogFiles = FILES): CityPage[] {
  return Object.entries(files)
    .flatMap(([path, data]) => {
      const parsed = parseCityPage(data);
      return parsed.ok && parsed.city.slug === fileStem(path) ? [parsed.city] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name, "pl"));
}

export const getCityPage = (slug: string): CityPage | undefined => findCityPage(readCityPages(), slug);
