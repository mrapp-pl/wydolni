// Katalog startów (#166): pliki content/starty/*.json czytane przy budowie. Tylko serwer.
// Błędny plik nie wywraca strony — jest pomijany (walidator w CI wskazuje go z nazwy).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCatalogRace, type CatalogRace } from "@wydolni/core/race-catalog";
import { contentPaths } from "@wydolni/agents/repo";

export function readRaceCatalog(dir = join(contentPaths().root, "starty")): CatalogRace[] {
  let names: string[];
  try {
    names = readdirSync(dir).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return [];
  }
  const races: CatalogRace[] = [];
  for (const name of names) {
    try {
      const parsed = parseCatalogRace(JSON.parse(readFileSync(join(dir, name), "utf8")));
      if (parsed.ok) races.push(parsed.race);
    } catch {
      // niepoprawny JSON — pomijamy
    }
  }
  return races;
}
