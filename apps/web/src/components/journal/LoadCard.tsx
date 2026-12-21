"use client";

import { addDays } from "@wydolni/core/calendar";
import { loadSeries, loadStatus, WARMUP_DAYS } from "@wydolni/core/training-load";
import { withoutJournalDuplicates } from "@wydolni/core/strength-load";
import { weekMonotony } from "@wydolni/core/training-monotony";
import { toLoadActivity, type ActivityRow } from "@wydolni/data/activities";
import { useStrengthLoad } from "@/components/strength/useStrengthLoad";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { TrendChart } from "@/components/goals/TrendChart";
import { fmt, fmtSigned } from "@/components/nutrition/format";
import { Metric, MetricList } from "@/components/ui/Metric";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";

/** Pokazany okres (dni) — 12 tygodni. */
const RANGE_DAYS = 84;

/** „Forma i zmęczenie”: trzy liczby, opis słowny z core, wykres kondycji i zmęczenia z 12 tygodni. */
export function LoadCard({ rows, today }: { rows: readonly ActivityRow[]; today: string }) {
  const from = addDays(today, -(RANGE_DAYS - 1));
  const journal = rows.map(toLoadActivity);
  const strength = withoutJournalDuplicates(useStrengthLoad(RANGE_DAYS + WARMUP_DAYS), journal);
  const series = loadSeries([...journal, ...strength], from, today);
  const status = loadStatus(series);
  const showNumbers = status.state !== "noData";
  const monotony = showNumbers ? weekMonotony(series.points.map((p) => p.load)) : null;

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="load-title">
      <div className="flex flex-col gap-1">
        <div id="load-title">
          <SectionTitle>{t("journal.load.title")}</SectionTitle>
        </div>
        <p className="max-w-prose text-sm text-muted">{t("journal.load.lead")}</p>
      </div>
      {showNumbers ? (
        <MetricList cols={3}>
          {(["fitness", "fatigue", "form"] as const).map((key) => (
            <Metric
              key={key}
              label={t(`journal.load.${key}`)}
              value={key === "form" ? fmtSigned(status.form, 0) : fmt(status[key], 0)}
              hint={t(`journal.load.${key}Hint`)}
              labelClassName="text-sm font-medium text-muted"
            />
          ))}
        </MetricList>
      ) : null}
      <p className="text-md text-ink">{t(`journal.load.state.${status.state}`)}</p>
      {monotony ? (
        <p className="text-md text-ink" data-testid="load-monotony">
          {monotony.monotony === null ? t("journal.load.monotony.evenFlat") : t(`journal.load.monotony.${monotony.label}`, { value: fmt(monotony.monotony, 1) })}
        </p>
      ) : null}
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
