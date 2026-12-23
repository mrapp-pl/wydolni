"use client";

import { easyShareDrop } from "@wydolni/core/week-easy-share";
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
 * `easyShare` (ta sama kolejność) — procent czasu biegu z tętnem w strefie spokojnej (#2171); `columns` — kolumny
 * włączonych modułów (`weekLoadColumns`). Liczby z core (`weekLoadVsIntake`, `strengthWeeksTable`), tu tylko tekst.
 * `exportRows`: wiersze do pliku CSV (`weekLoadExportRows`, bez biegów ze Stravy); domyślnie te same co na ekranie.
 */
export function WeekLoadIntakeCard({
  rows,
  exportRows = rows,
  strength = null,
  easyShare = null,
  columns = { running: true, nutrition: true },
}: {
  rows: WeekLoadRow[];
  exportRows?: WeekLoadRow[];
  strength?: readonly (StrengthWeekCount | null)[] | null;
  easyShare?: readonly (number | null)[] | null;
  columns?: { running: boolean; nutrition: boolean };
}) {
  if (rows.length === 0) return null;
  const { running, nutrition } = columns;
  const easy = running ? easyShare : null;
  const drop = easy ? easyShareDrop(easy) : null;
  const mark = t("goals.trends.weekLoad.partialMark");
  const dash = t("goals.trends.weekLoad.none");
  return (
    <Card className="trends-print-keep flex flex-col gap-2" data-testid="week-load-intake">
      <SectionTitle>{t(nutrition ? "goals.trends.weekLoad.title" : "goals.trends.weekLoad.titlePlain")}</SectionTitle>
      <DataTable
        className="!p-0 !border-0 !shadow-none"
        caption={t("goals.trends.weekLoad.caption")}
        headers={[
          t("goals.trends.weekLoad.colWeek"),
          ...(running ? [t("goals.trends.weekLoad.colRun")] : []),
          ...(easy ? [t("goals.trends.weekLoad.colEasy")] : []),
          ...(nutrition ? [t("goals.trends.weekLoad.colKcal")] : []),
          t("goals.trends.weekLoad.colWeight"),
          ...(strength ? [t("goals.trends.weekLoad.colStrength")] : []),
        ]}
        rows={rows.map((r, i) => ({
          key: r.weekStart,
          cells: [
            <>
              {shortDate(r.weekStart)}
              {(nutrition ? r.partial : r.current) ? (
                <>
                  {" "}
                  <span aria-hidden="true">{mark}</span>
                  <span className="sr-only">{t("goals.trends.weekLoad.partialSr")}</span>
                </>
              ) : null}
            </>,
            ...(running ? [`${fmt(r.runKm, 1)} km · ${r.runMinutes} min`] : []),
            ...(easy ? [typeof easy[i] === "number" ? `${easy[i]}%` : dash] : []),
            ...(nutrition ? [r.avgKcal !== null ? fmt(r.avgKcal, 0) : dash] : []),
            r.weightTrendDeltaKg !== null ? fmtSigned(r.weightTrendDeltaKg, 1) : dash,
            ...(strength ? [strengthCell(strength[i] ?? null, dash)] : []),
          ],
        }))}
      />
      {drop ? <p className="max-w-prose text-md text-ink">{t("goals.trends.weekLoad.easyDrop", { from: drop.fromPct, to: drop.toPct })}</p> : null}
      <p className="text-sm text-muted">{t(nutrition ? "goals.trends.weekLoad.legend" : "goals.trends.weekLoad.legendPlain")}</p>
      {easy ? <p className="text-sm text-muted">{t("goals.trends.weekLoad.easyLegend")}</p> : null}
      {strength ? <p className="text-sm text-muted">{t("goals.trends.weekLoad.strengthLegend")}</p> : null}
      <p className="text-sm text-muted">{t("goals.trends.weekLoad.note")}</p>
      {exportRows.length > 0 ? (
        <Button
          variant="secondary"
          size="sm"
          className="self-start print:hidden"
          onClick={() => downloadBlob(new Blob([weekTableCsv(exportRows, strength, columns)], { type: "text/csv;charset=utf-8" }), weekTableCsvName(todayLocal()))}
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
