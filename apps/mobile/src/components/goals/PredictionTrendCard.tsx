import { View } from "react-native";
import { type PredictionTrend, type TrendTargetId } from "@wydolni/core/form-predictions";
import { formatDuration } from "@wydolni/core/time";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { dayLabel } from "@/components/nutrition/parts";

const DISTANCE: Record<TrendTargetId, "goals.trends.predictionTrend.distance5k" | "goals.trends.predictionTrend.distance10k"> = {
  "5k": "goals.trends.predictionTrend.distance5k",
  "10k": "goals.trends.predictionTrend.distance10k",
};

/**
 * #2188 on the phone: the from → to sentence per distance and the two-weekly points of the main distance as a short
 * list (no line chart on the phone yet). Numbers from `predictionTrend` in core; hidden when it is null.
 */
export function PredictionTrendCard({ trend }: { trend: PredictionTrend | null }) {
  if (!trend) return null;
  const shown = (["10k", "5k"] as const).filter((d) => trend.change[d] !== null);
  const main = shown[0];
  return (
    <Card>
      <AppText variant="title">{t("goals.trends.predictionTrend.title")}</AppText>
      <AppText variant="caption" tone="muted">
        {t("goals.trends.predictionTrend.lead")}
      </AppText>
      {shown.map((d) => {
        const c = trend.change[d]!;
        return (
          <AppText key={d} variant="label">
            {t("goals.trends.predictionTrend.change", { distance: t(DISTANCE[d]), from: formatDuration(c.from), to: formatDuration(c.to) })}
          </AppText>
        );
      })}
      {main ? (
        <View style={{ gap: space.xs }}>
          {trend.points.map((p) => {
            const s = p.seconds[main];
            return (
              <AppText key={p.date} variant="caption">
                {t("goals.trends.predictionTrend.point", { date: dayLabel(p.date), time: s === null ? t("goals.trends.predictionTrend.noValue") : formatDuration(s) })}
              </AppText>
            );
          })}
        </View>
      ) : null}
      <AppText variant="caption" tone="muted">
        {t("goals.trends.predictionTrend.note")}
      </AppText>
    </Card>
  );
}
