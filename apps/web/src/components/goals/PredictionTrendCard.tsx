"use client";

import { type PredictionTrend, type TrendTargetId } from "@wydolni/core/form-predictions";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { TrendChart } from "./TrendChart";

const DISTANCE: Record<TrendTargetId, "goals.trends.predictionTrend.distance5k" | "goals.trends.predictionTrend.distance10k"> = {
  "5k": "goals.trends.predictionTrend.distance5k",
  "10k": "goals.trends.predictionTrend.distance10k",
};

/**
 * #2188: predicted 5 km / 10 km time every two weeks over 12 weeks (numbers from `predictionTrend` in core), with one
 * sentence per distance. Hidden when the trend is null (fewer than 4 points).
 */
export function PredictionTrendCard({ trend }: { trend: PredictionTrend | null }) {
  if (!trend) return null;
  const shown = (["10k", "5k"] as const).filter((d) => trend.change[d] !== null);
  const main = shown[0];
  return (
    <Card className="flex flex-col gap-2" data-testid="prediction-trend">
      <SectionTitle>{t("goals.trends.predictionTrend.title")}</SectionTitle>
      <p className="text-sm text-muted">{t("goals.trends.predictionTrend.lead")}</p>
      {shown.map((d) => {
        const c = trend.change[d]!;
        return (
          <p key={d} className="font-numeric text-md text-ink">
            {t("goals.trends.predictionTrend.change", { distance: t(DISTANCE[d]), from: formatDuration(c.from), to: formatDuration(c.to) })}
          </p>
        );
      })}
      {main ? (
        // One distance per chart: 5 and 10 km on one axis flatten both lines.
        <TrendChart
          title={t("goals.trends.predictionTrend.chartTitle", { distance: t(DISTANCE[main]) })}
          days={trend.points.map((p) => p.date)}
          series={[{ label: t(DISTANCE[main]), values: trend.points.map((p) => p.seconds[main]), tone: "accent", style: "line" }]}
          format={formatDuration}
          hue="move"
        />
      ) : null}
      <p className="text-sm text-muted">{t("goals.trends.predictionTrend.note")}</p>
    </Card>
  );
}
