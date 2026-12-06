"use client";

import { addDays } from "@wydolni/core/calendar";
import { loadSeries, loadStatus, type LoadActivity } from "@wydolni/core/training-load";
import type { ActivityRow } from "@wydolni/data/activities";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { TrendChart } from "@/components/goals/TrendChart";
import { fmt, fmtSigned } from "@/components/nutrition/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";

/** Pokazany okres (dni) — 12 tygodni. */
const RANGE_DAYS = 84;

export function toLoadActivity(a: ActivityRow): LoadActivity {
  return { date: a.local_date, durationS: a.duration_s ?? 0, rpe: a.rpe, sport: a.sport, unitCode: a.catalog_unit_code };
}

/** „Forma i zmęczenie”: trzy liczby, opis słowny z core, wykres kondycji i zmęczenia z 12 tygodni. */
export function LoadCard({ rows, today }: { rows: readonly ActivityRow[]; today: string }) {
  const from = addDays(today, -(RANGE_DAYS - 1));
  const series = loadSeries(rows.map(toLoadActivity), from, today);
  const status = loadStatus(series);
  const showNumbers = status.state !== "noData";

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="load-title">
      <div className="flex flex-col gap-1">
        <div id="load-title">
          <SectionTitle>{t("journal.load.title")}</SectionTitle>
        </div>
        <p className="max-w-prose text-sm text-muted">{t("journal.load.lead")}</p>
      </div>
      {showNumbers ? (
        <dl className="grid grid-cols-3 gap-x-3">
          {(
            [
              ["fitness", fmt(status.fitness, 0)],
              ["fatigue", fmt(status.fatigue, 0)],
              ["form", fmtSigned(status.form, 0)],
            ] as const
          ).map(([key, value]) => (
            <div key={key} className="flex min-w-0 flex-col">
              <dt className="truncate text-sm font-medium text-muted">{t(`journal.load.${key}`)}</dt>
              <dd className="font-numeric text-xl font-semibold text-ink">{value}</dd>
              <dd className="truncate text-sm text-muted">{t(`journal.load.${key}Hint`)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <p className="text-md text-ink">{t(`journal.load.state.${status.state}`)}</p>
      {status.spike ? <Notice tone="warn">{t("journal.load.spike")}</Notice> : null}
      {showNumbers ? (
        <TrendChart
          title={t("journal.load.chart")}
          days={series.points.map((p) => p.date)}
          series={[
            { label: t("journal.load.fitness"), values: series.points.map((p) => p.fitness), tone: "accent", style: "line" },
            { label: t("journal.load.fatigue"), values: series.points.map((p) => p.fatigue), tone: "muted", style: "line" },
          ]}
          format={(v) => fmt(v, 0)}
          zeroBased
        />
      ) : null}
      {series.estimated > 0 ? (
        <p className="text-sm text-muted">
          {tp("journal.load.estimated", series.estimated)} {t("journal.load.estimatedHint")}
        </p>
      ) : null}
      <p className="text-sm text-muted">{t("journal.load.note")}</p>
    </Card>
  );
}
