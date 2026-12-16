import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { todayLocal } from "@wydolni/core/calendar";
import { type CsvExportKind, loadCsvExport } from "@wydolni/data/csv-export";
import { exportAllData, exportFileName, serializeExport } from "@wydolni/data/account";
import { t } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";

// Eksport wszystkich danych (JSON) i arkusz miesięczny żywienia (XLSX, `nutrition/exportXlsx.ts`).
const EXPORT_FILE = /^wydolni-(dane-\d{4}-\d{2}-\d{2}\.json|\d{4}-\d{2}\.xlsx|(treningi|dane-ciala|8-tygodni)-\d{4}-\d{2}-\d{2}\.csv|\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.gpx)$/;

export type ExportResult = { kind: "shared"; file: string } | { kind: "unavailable" } | { kind: "error" };

/**
 * Eksport: plik JSON w katalogu cache aplikacji i systemowy arkusz udostępniania
 * (zapis w Plikach / na Dysku, wysłanie e-mailem). Plik zostaje w cache do kolejnego eksportu
 * albo do usunięcia danych — Android czyta go jeszcze po zamknięciu arkusza.
 */
export async function shareExport(source: "device" | "active" = "device"): Promise<ExportResult> {
  if (!(await Sharing.isAvailableAsync())) return { kind: "unavailable" };
  try {
    const data = await exportAllData(store, { source });
    const name = exportFileName(data);
    const file = new File(Paths.cache, name);
    file.create({ overwrite: true });
    await file.write(serializeExport(data));
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      UTI: "public.json",
      dialogTitle: t("settings.data.export.shareTitle"),
    });
    return { kind: "shared", file: name };
  } catch {
    return { kind: "error" };
  }
}

/** CSV treningów albo danych ciała (te same pliki co w wersji web); `empty` gdy nie ma czego eksportować. */
export async function shareCsv(kind: CsvExportKind): Promise<ExportResult | { kind: "empty" }> {
  if (!(await Sharing.isAvailableAsync())) return { kind: "unavailable" };
  try {
    const out = await loadCsvExport(store, kind, todayLocal());
    if (!out) return { kind: "empty" };
    const file = new File(Paths.cache, out.name);
    file.create({ overwrite: true });
    await file.write(out.text);
    await Sharing.shareAsync(file.uri, {
      mimeType: "text/csv",
      UTI: "public.comma-separated-values-text",
      dialogTitle: t("settings.data.export.shareTitle"),
    });
    return { kind: "shared", file: out.name };
  } catch {
    return { kind: "error" };
  }
}

/** A ready CSV text (e.g. the 8-week table, #2178) as a file in the cache and the system share sheet. */
export async function shareCsvText(name: string, text: string): Promise<ExportResult> {
  if (!(await Sharing.isAvailableAsync())) return { kind: "unavailable" };
  try {
    const file = new File(Paths.cache, name);
    file.create({ overwrite: true });
    await file.write(text);
    await Sharing.shareAsync(file.uri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text", dialogTitle: t("settings.data.export.shareTitle") });
    return { kind: "shared", file: name };
  } catch {
    return { kind: "error" };
  }
}

/** Usuwa z cache pliki wcześniejszych eksportów (część „wszystkich danych” na urządzeniu). */
export function removeExportFiles(): void {
  try {
    for (const entry of Paths.cache.list()) {
      if (entry instanceof File && EXPORT_FILE.test(entry.name)) entry.delete();
    }
  } catch {
    // brak katalogu albo uprawnień — nic do sprzątania
  }
}
