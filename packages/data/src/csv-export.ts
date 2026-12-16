// CSV exports from local data for the phone (training journal, body data). Builders live in @wydolni/core;
// this only reads the user's own rows and names the file. Nothing is sent anywhere.

import { activitiesToCsv } from "@wydolni/core/activity-csv";
import { raceResultsCsv } from "@wydolni/core/race-results-csv";
import { wellnessToCsv } from "@wydolni/core/wellness-csv";
import { createActivitiesRepo } from "./activities";
import { createRacesRepo } from "./races";
import type { KeyValueStore } from "./store";
import { createWellnessRepo } from "./wellness";

export type CsvExportKind = "training" | "body" | "races";

export interface CsvExport {
  name: string;
  text: string;
}

/** File names produced here; the phone's cleanup matches them (keep in sync with exportFile.ts). */
const FILE_PART: Record<CsvExportKind, string> = { training: "treningi", body: "dane-ciala", races: "starty" };
export const csvExportName = (kind: CsvExportKind, today: string) => `wydolni-${FILE_PART[kind]}-${today}.csv`;

/** The file for `kind`, or null when there is nothing to export (no empty files). Same builders as the web export. */
export async function loadCsvExport(store: KeyValueStore, kind: CsvExportKind, today: string): Promise<CsvExport | null> {
  if (kind === "training") {
    const rows = await createActivitiesRepo(store).list();
    return rows.length === 0 ? null : { name: csvExportName(kind, today), text: activitiesToCsv(rows) };
  }
  if (kind === "races") {
    const repo = createRacesRepo(store);
    const races = await repo.list();
    return races.length === 0 ? null : { name: csvExportName(kind, today), text: raceResultsCsv(races, await repo.allResults()) };
  }
  const text = wellnessToCsv(await createWellnessRepo(store).range("0000-01-01", "9999-12-31"));
  return text.split("\r\n").length > 2 ? { name: csvExportName(kind, today), text } : null;
}
