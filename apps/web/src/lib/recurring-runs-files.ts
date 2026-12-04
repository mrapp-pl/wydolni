// Katalog biegów cyklicznych (#74): pliki content/cykliczne/*.json czytane przy budowie. Tylko serwer.
// Błędny plik nie wywraca strony — jest pomijany (test w CI wskazuje go z nazwy).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseRecurringRun, type RecurringRun } from "@wydolni/core/recurring-runs";
import { contentPaths } from "@wydolni/agents/repo";

export function readRecurringRuns(dir = join(contentPaths().root, "cykliczne")): RecurringRun[] {
  let names: string[];
  try {
    names = readdirSync(dir).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return [];
  }
  const runs: RecurringRun[] = [];
  for (const name of names) {
    try {
      const parsed = parseRecurringRun(JSON.parse(readFileSync(join(dir, name), "utf8")));
      if (parsed.ok) runs.push(parsed.run);
    } catch {
      // niepoprawny JSON — pomijamy
    }
  }
  return runs;
}
