import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { activityToGpx, gpxFileName, type GpxExportInput } from "@wydolni/core/activity-gpx-export";
import { t } from "@wydolni/ui-tokens/i18n";

export type GpxShareResult = { kind: "shared" } | { kind: "unavailable" } | { kind: "error" };

/**
 * GPX aktywności: plik w katalogu cache i systemowy arkusz udostępniania. Plik zostaje w cache
 * (Android czyta go po zamknięciu arkusza); sprząta go `removeExportFiles` przy usuwaniu danych.
 */
export async function shareActivityGpx(input: GpxExportInput, localDate: string): Promise<GpxShareResult> {
  try {
    if (!(await Sharing.isAvailableAsync())) return { kind: "unavailable" };
    const file = new File(Paths.cache, `wydolni-${gpxFileName(localDate, input.title)}`);
    file.create({ overwrite: true });
    await file.write(activityToGpx(input));
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/gpx+xml",
      UTI: "com.topografix.gpx",
      dialogTitle: t("journal.detail.exportGpxShareTitle"),
    });
    return { kind: "shared" };
  } catch {
    return { kind: "error" };
  }
}
