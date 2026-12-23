import { todayLocal } from "@wydolni/core/calendar";
import type { CsvExportKind } from "@wydolni/data/csv-export";
import { getStore } from "./data";
import { downloadBlob } from "./download";

export type CsvDownloadResult = "saved" | "empty" | "failed";

/**
 * Builds one of the CSV exports from the user's own data and saves it as a file on this device. `empty`: there is
 * nothing to export yet. The builders load on the click, so screens with the button stay light.
 */
export async function downloadCsvExport(kind: CsvExportKind): Promise<CsvDownloadResult> {
  try {
    const { loadCsvExport } = await import("@wydolni/data/csv-export");
    const out = await loadCsvExport(getStore(), kind, todayLocal());
    if (!out) return "empty";
    downloadBlob(new Blob([out.text], { type: "text/csv;charset=utf-8" }), out.name);
    return "saved";
  } catch {
    return "failed";
  }
}
