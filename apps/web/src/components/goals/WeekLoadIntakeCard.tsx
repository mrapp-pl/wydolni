"use client";

import type { StrengthWeekCount } from "@wydolni/core/strength-weeks";
import { todayLocal } from "@wydolni/core/calendar";
import { weekTableCsv, weekTableCsvName, type WeekLoadRow } from "@wydolni/core/week-load-intake";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt, fmtSigned } from "@/components/nutrition/format";
import { shortDate } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { downloadBlob } from "@/lib/download";

/**
 * 8 tygodni obok siebie: bieganie, średnie spożycie, zmiana trendu wagi, a z modułem siłowym — treningi siłowe
 * zrobione / zaplanowane (`strength`, ta sama kolejność tygodni co `rows`; null = bez kolumny).
 * Liczby z core (`weekLoadVsIntake`, `strengthWeeksTable`), tu tylko tekst. `exportRows`: wiersze do pliku CSV
 * (`weekLoadExportRows`, bez biegów ze Stravy); domyślnie te same co na ekranie.
 */
type Props = { rows: WeekLoadRow[]; exportRows?: WeekLoadRow[]; strength?: readonly (StrengthWeekCount | null)[] | null };

export function WeekLoadIntakeCard({ rows, exportRows = rows, strength = null }: Props) {
  if (rows.length === 0) return null;
  const mark = t("goals.trends.weekLoad.partialMark");
  const dash = t("goals.trends.weekLoad.none");
  return (
    <Card className="flex flex-col gap-2" data-testid="week-load-intake">
      <SectionTitle>{t("goals.trends.weekLoad.title")}</SectionTitle>
      <DataTable
        className="!p-0 !border-0 !shadow-none"
        caption={t("goals.trends.weekLoad.caption")}
        headers={[
          t("goals.trends.weekLoad.colWeek"),
          t("goals.trends.weekLoad.colRun"),
          t("goals.trends.weekLoad.colKcal"),
          t("goals.trends.weekLoad.colWeight"),
          ...(strength ? [t("goals.trends.weekLoad.colStrength")] : []),
        ]}
        rows={rows.map((r, i) => ({
          key: r.weekStart,
          cells: [
            <>
              {shortDate(r.weekStart)}
              {r.partial ? (
                <>
                  {" "}
                  <span aria-hidden="true">{mark}</span>
                  <span className="sr-only">{t("goals.trends.weekLoad.partialSr")}</span>
                </>
              ) : null}
            </>,
            `${fmt(r.runKm, 1)} km · ${r.runMinutes} min`,
            r.avgKcal !== null ? fmt(r.avgKcal, 0) : dash,
            r.weightTrendDeltaKg !== null ? fmtSigned(r.weightTrendDeltaKg, 1) : dash,
            ...(strength ? [strengthCell(strength[i] ?? null, dash)] : []),
          ],
        }))}
      />
      <p className="text-sm text-muted">{t("goals.trends.weekLoad.legend")}</p>
      {strength ? <p className="text-sm text-muted">{t("goals.trends.weekLoad.strengthLegend")}</p> : null}
      <p className="text-sm text-muted">{t("goals.trends.weekLoad.note")}</p>
      {exportRows.length > 0 ? (
        <Button
          variant="secondary"
          size="sm"
          className="self-start print:hidden"
          onClick={() => downloadBlob(new Blob([weekTableCsv(exportRows, strength)], { type: "text/csv;charset=utf-8" }), weekTableCsvName(todayLocal()))}
        >
          {t("goals.trends.weekLoad.download")}
        </Button>
      ) : (
        <p className="text-sm text-muted print:hidden">{t("goals.trends.weekLoad.noFile")}</p>
      )}
    </Card>
  );
}

function strengthCell(cell: StrengthWeekCount | null, dash: string) {
  if (!cell) return dash;
  return (
    <>
      <span aria-hidden="true">{`${cell.done}/${cell.planned}`}</span>
      <span className="sr-only">{t("goals.trends.weekLoad.strengthSr", { done: cell.done, planned: cell.planned })}</span>
    </>
  );
}
