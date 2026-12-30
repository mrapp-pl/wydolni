// Recurring runs (#74): content/cykliczne/*.json, bundled at build time (see catalog-files.test.ts for why not node:fs).
// Server only. A file that fails validation is skipped here; the test in CI names it.
import { parseRecurringRun, type RecurringRun } from "@wydolni/core/recurring-runs";
import type { CatalogFiles } from "./catalog-files";

const FILES: CatalogFiles = import.meta.glob("../../../../content/cykliczne/*.json", { eager: true, import: "default" });

export function readRecurringRuns(files: CatalogFiles = FILES): RecurringRun[] {
  return Object.values(files).flatMap((data) => {
    const parsed = parseRecurringRun(data);
    return parsed.ok ? [parsed.run] : [];
  });
}
