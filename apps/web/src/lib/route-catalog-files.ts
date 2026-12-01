// Katalog tras (#346): pliki content/trasy/<miasto>/<id>.json czytane przy budowie. Tylko serwer.
// Błędny plik nie wywraca strony — jest pomijany (walidator w CI wskazuje go z nazwy).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseRoute, type RouteEntry } from "@wydolni/core/route-catalog";
import { contentPaths } from "@wydolni/agents/repo";

export function readRouteCatalog(dir = join(contentPaths().root, "trasy")): RouteEntry[] {
  let cities: string[];
  try {
    cities = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  } catch {
    return [];
  }
  const routes: RouteEntry[] = [];
  for (const city of cities) {
    let names: string[];
    try {
      names = readdirSync(join(dir, city)).filter((n) => n.endsWith(".json")).sort();
    } catch {
      continue;
    }
    for (const name of names) {
      try {
        const parsed = parseRoute(JSON.parse(readFileSync(join(dir, city, name), "utf8")));
        if (parsed.ok) routes.push(parsed.route);
      } catch {
        // niepoprawny JSON — pomijamy
      }
    }
  }
  return routes;
}
