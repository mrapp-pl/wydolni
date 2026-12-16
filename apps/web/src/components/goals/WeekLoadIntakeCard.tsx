"use client";

import { easyShareDrop } from "@wydolni/core/week-easy-share";
import type { WeekLoadRow } from "@wydolni/core/week-load-intake";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt, fmtSigned } from "@/components/nutrition/format";
import { shortDate } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";

/**
 * 8 tygodni obok siebie: bieganie, średnie spożycie, zmiana trendu wagi i (gdy są biegi z tętnem) udział spokojnego
 * biegania. Liczby z core (`weekLoadVsIntake`, `weeklyEasyShare`), tu tylko tekst.
 */
export function WeekLoadIntakeCard({ rows, easyPcts = null }: { rows: WeekLoadRow[]; easyPcts?: readonly (number | null)[] | null }) {
  if (rows.length === 0) return null;
  // Kolumna tylko wtedy, gdy któryś tydzień ma wartość (bez tętna w ogóle tabela zostaje jak była).
  const easy = easyPcts && easyPcts.length === rows.length && easyPcts.some((p) => p !== null) ? easyPcts : null;
  const drop = easy ? easyShareDrop(easy, rows[rows.length - 1]?.current ?? true) : null;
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
          ...(easy ? [t("goals.trends.weekLoad.colEasy")] : []),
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
            ...(easy ? [easy[i] !== null && easy[i] !== undefined ? `${easy[i]}%` : dash] : []),
          ],
        }))}
      />
      {drop ? <p className="text-md text-ink">{t("goals.trends.weekLoad.easyDrop", { from: drop.fromPct, to: drop.toPct })}</p> : null}
      <p className="text-sm text-muted">{t("goals.trends.weekLoad.legend")}</p>
      {easy ? <p className="text-sm text-muted">{t("goals.trends.weekLoad.easyLegend")}</p> : null}
      <p className="text-sm text-muted">{t("goals.trends.weekLoad.note")}</p>
    </Card>
  );
}
