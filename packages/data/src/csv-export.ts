// CSV exports from local data (training journal, body data, strength log). Builders live in @wydolni/core;
// this only reads the user's own rows and names the file. Nothing is sent anywhere.

import { activitiesToCsv } from "@wydolni/core/activity-csv";
import { strengthCsvHasRows, strengthLogCsv, type StrengthCsvItem } from "@wydolni/core/strength-csv";
import { wellnessToCsv } from "@wydolni/core/wellness-csv";
import { createActivitiesRepo } from "./activities";
import type { KeyValueStore } from "./store";
import { createStrengthRepo } from "./strength";
import { createWellnessRepo } from "./wellness";

export type CsvExportKind = "training" | "body" | "strength";

export interface CsvExport {
  name: string;
  text: string;
}

/** File names produced here; the phone's cleanup matches them (keep in sync with exportFile.ts). */
const FILE_PART: Record<CsvExportKind, string> = { training: "treningi", body: "dane-ciala", strength: "silownia" };
export const csvExportName = (kind: CsvExportKind, today: string) => `wydolni-${FILE_PART[kind]}-${today}.csv`;

/** Every prescription of the user's own programs (archived included) with its log, for the strength CSV (#2108). */
export async function strengthCsvItems(store: KeyValueStore): Promise<StrengthCsvItem[]> {
  const repo = createStrengthRepo(store);
  const items: StrengthCsvItem[] = [];
  for (const program of await repo.listPrograms({ includeArchived: true })) {
    const loaded = await repo.load(program.id);
    for (const { session, items: rows } of [...(loaded?.sessions ?? []), ...(loaded?.accessory ?? [])]) {
      for (const { prescription, log } of rows) {
        items.push({ programTitle: program.title, week: session.week, sessionLabel: session.label, prescription, log });
      }
    }
  }
  return items;
}

/** The file for `kind`, or null when there is nothing to export (no empty files). Same builders as the web export. */
export async function loadCsvExport(store: KeyValueStore, kind: CsvExportKind, today: string): Promise<CsvExport | null> {
  if (kind === "training") {
    const rows = await createActivitiesRepo(store).list();
    return rows.length === 0 ? null : { name: csvExportName(kind, today), text: activitiesToCsv(rows) };
  }
  if (kind === "strength") {
    const text = strengthLogCsv(await strengthCsvItems(store));
    return strengthCsvHasRows(text) ? { name: csvExportName(kind, today), text } : null;
  }
  const text = wellnessToCsv(await createWellnessRepo(store).range("0000-01-01", "9999-12-31"));
  return text.split("\r\n").length > 2 ? { name: csvExportName(kind, today), text } : null;
}
