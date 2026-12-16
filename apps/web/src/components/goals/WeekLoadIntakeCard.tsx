"use client";

import type { WeekLoadRow } from "@wydolni/core/week-load-intake";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt, fmtSigned } from "@/components/nutrition/format";
import { shortDate } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";

/** 8 tygodni obok siebie: bieganie, średnie spożycie, zmiana trendu wagi. Liczby z core (`weekLoadVsIntake`), tu tylko tekst. */
export function WeekLoadIntakeCard({ rows }: { rows: WeekLoadRow[] }) {
  if (rows.length === 0) return null;
  const mark = t("goals.trends.weekLoad.partialMark");
  const dash = t("goals.trends.weekLoad.none");
  return (
    <Card className="trends-print-keep flex flex-col gap-2" data-testid="week-load-intake">
      <SectionTitle>{t("goals.trends.weekLoad.title")}</SectionTitle>
      <DataTable
        className="!p-0 !border-0 !shadow-none"
        caption={t("goals.trends.weekLoad.caption")}
        headers={[
          t("goals.trends.weekLoad.colWeek"),
          t("goals.trends.weekLoad.colRun"),
          t("goals.trends.weekLoad.colKcal"),
          t("goals.trends.weekLoad.colWeight"),
        ]}
        rows={rows.map((r) => ({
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
          ],
        }))}
      />
      <p className="text-sm text-muted">{t("goals.trends.weekLoad.legend")}</p>
      <p className="text-sm text-muted">{t("goals.trends.weekLoad.note")}</p>
    </Card>
  );
}
