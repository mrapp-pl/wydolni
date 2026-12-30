// Race catalogue (#166): content/starty/*.json, bundled at build time (see catalog-files.test.ts for why not node:fs).
// Server only. A file that fails validation is skipped here; the validator in CI names it.
import { parseCatalogRace, type CatalogRace } from "@wydolni/core/race-catalog";
import type { CatalogFiles } from "./catalog-files";

const FILES: CatalogFiles = import.meta.glob("../../../../content/starty/*.json", { eager: true, import: "default" });

export function readRaceCatalog(files: CatalogFiles = FILES): CatalogRace[] {
  return Object.values(files).flatMap((data) => {
    const parsed = parseCatalogRace(data);
    return parsed.ok ? [parsed.race] : [];
  });
}
