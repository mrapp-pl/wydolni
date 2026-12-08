// CSV exports from local data for the phone (training journal, body data). Builders live in @wydolni/core;
// this only reads the user's own rows and names the file. Nothing is sent anywhere.

import { activitiesToCsv } from "@wydolni/core/activity-csv";
import { wellnessToCsv } from "@wydolni/core/wellness-csv";
import { createActivitiesRepo } from "./activities";
import type { KeyValueStore } from "./store";
import { createWellnessRepo } from "./wellness";

export type CsvExportKind = "training" | "body";

export interface CsvExport {
  name: string;
  text: string;
}

/** File names produced here; the phone's cleanup matches them (keep in sync with exportFile.ts). */
export const csvExportName = (kind: CsvExportKind, today: string) => `wydolni-${kind === "training" ? "treningi" : "dane-ciala"}-${today}.csv`;

/** The file for `kind`, or null when there is nothing to export (no empty files). Same builders as the web export. */
export async function loadCsvExport(store: KeyValueStore, kind: CsvExportKind, today: string): Promise<CsvExport | null> {
  if (kind === "training") {
    const rows = await createActivitiesRepo(store).list();
    return rows.length === 0 ? null : { name: csvExportName(kind, today), text: activitiesToCsv(rows) };
  }
  const text = wellnessToCsv(await createWellnessRepo(store).range("0000-01-01", "9999-12-31"));
  return text.split("\r\n").length > 2 ? { name: csvExportName(kind, today), text } : null;
}
