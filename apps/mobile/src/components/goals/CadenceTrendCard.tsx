import { cadenceTrend, type CadenceTrendRun } from "@wydolni/core/cadence-trend";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { WeekBars } from "./WeekBars";

/** "Kadencja w spokojnych biegach": weekly median cadence over 8 weeks (#2166). Numbers from core; hidden with thin data. */
export function CadenceTrendCard({ runs, today }: { runs: readonly CadenceTrendRun[]; today: string }) {
  const trend = cadenceTrend(runs, today);
  if (!trend) return null;
  const kind = trend.change > 0 ? "up" : trend.change < 0 ? "down" : "same";
  return (
    <Card testID="cadence-trend">
      <AppText variant="title">{t("goals.trends.cadence.title")}</AppText>
      <AppText>{t(`goals.trends.cadence.${kind}`, { spm: trend.currentSpm, n: Math.abs(trend.change) })}</AppText>
      <WeekBars values={trend.weeks.map((w) => w.spm)} label={t("goals.trends.cadence.barsLabel")} />
      <AppText variant="caption" tone="muted">
        {t("goals.trends.cadence.note")}
      </AppText>
    </Card>
  );
}
