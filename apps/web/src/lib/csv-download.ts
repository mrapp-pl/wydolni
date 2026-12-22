import { todayLocal } from "@wydolni/core/calendar";
import type { CsvExportKind } from "@wydolni/data/csv-export";
import { getStore } from "./data";
import { downloadBlob } from "./download";

/**
 * Builds one of the CSV exports from the user's own data and saves it as a file on this device. False when there is
 * nothing to export (or it failed). The builders load on the click, so screens with the button stay light.
 */
export async function downloadCsvExport(kind: CsvExportKind): Promise<boolean> {
  try {
    const { loadCsvExport } = await import("@wydolni/data/csv-export");
    const out = await loadCsvExport(getStore(), kind, todayLocal());
    if (out) downloadBlob(new Blob([out.text], { type: "text/csv;charset=utf-8" }), out.name);
    return out !== null;
  } catch {
    return false;
  }
}
