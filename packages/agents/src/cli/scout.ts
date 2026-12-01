// pnpm --filter @wydolni/agents scout [--since RRRR-MM-DD --until RRRR-MM-DD] [--only id1,id2] [--dry-run]
// Domyślnie: poprzedni pełny tydzień (pon–niedz.) wg Europe/Warsaw.

import { warsawDate } from "../date";
import { previousWeek, runScout } from "../scout";
import { loadSources } from "../sources";
import { parseArgs, str } from "./args";

const { flags } = parseArgs(process.argv.slice(2));
const week = previousWeek(warsawDate());
const since = str(flags.since) ?? week.since;
const until = str(flags.until) ?? week.until;
const only = str(flags.only)?.split(",").map((s) => s.trim());

try {
  const { file, inbox } = await runScout({
    sources: loadSources(),
    since,
    until,
    only,
    dryRun: flags["dry-run"] === true,
    log: (line) => console.log(line),
  });
  console.log(`\nZapisano ${inbox.items.length} pozycji → ${file}`);
  console.log("Pole `note` uzupełnia agent-redaktor: 1–2 zdania własnymi słowami, same fakty.");
} catch (error) {
  console.error(`Zwiadowca przerwał pracę: ${(error as Error).message}`);
  process.exit(1);
}
