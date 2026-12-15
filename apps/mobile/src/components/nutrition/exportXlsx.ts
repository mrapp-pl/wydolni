import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { buildMonthlyExport, type ExportLabels } from "@wydolni/data/monthly-export";
import { XLSX_MIME } from "@wydolni/data/xlsx";
import { t } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { toPolishDecimalText } from "@wydolni/core/calculators";

/** Teksty arkusza z plików tłumaczeń (jak na web). */
const labels: ExportLabels = {
  sheet: (key) => t(`nutrition.export.sheets.${key}`),
  column: (key) => t(`nutrition.export.columns.${key}`),
  mealType: (type) => t(`nutrition.meals.types.${type}`),
  dayKind: (kind) => t(`nutrition.dayKind.${kind}`),
  sport: (sport) => t(`journal.sport.${sport}`),
  planStatus: (status) => t(`plan.status.${status}`),
  racePriority: (priority) => t(`races.priority.${priority}`),
  shoeRole: (role) => t(`shoes.roles.${role}`),
  shoeWear: (wear) => t(`shoes.wear.${wear}`),
  amountUnit: (unit, value) => t(`nutrition.export.amount.${unit}`, { value: toPolishDecimalText(value) }),
  offSource: t("nutrition.export.offSource"),
  ownSource: t("nutrition.export.ownSource"),
};

export type XlsxResult = { kind: "shared"; file: string } | { kind: "unavailable" } | { kind: "error" };

/**
 * Arkusz miesięczny (XLSX) w katalogu cache i systemowy arkusz udostępniania (Pliki, Dysk, e-mail).
 * Nazwa `wydolni-RRRR-MM.xlsx` — plik w cache usuwa „Usuń wszystkie dane” w Ustawieniach (`removeExportFiles`),
 * a kolejny eksport tego samego miesiąca go nadpisuje.
 */
export async function shareMonthlyXlsx(month: string): Promise<XlsxResult> {
  if (!(await Sharing.isAvailableAsync())) return { kind: "unavailable" };
  try {
    const { fileName, bytes } = await buildMonthlyExport(store, month, labels);
    const file = new File(Paths.cache, fileName);
    file.create({ overwrite: true });
    await file.write(bytes);
    await Sharing.shareAsync(file.uri, {
      mimeType: XLSX_MIME,
      UTI: "org.openxmlformats.spreadsheetml.sheet",
      dialogTitle: t("nutrition.export.share"),
    });
    return { kind: "shared", file: fileName };
  } catch {
    return { kind: "error" };
  }
}
