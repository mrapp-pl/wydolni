import { efficiencyTrend, type EfficiencyTrendRun } from "@wydolni/core/efficiency-factor";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt } from "@/components/nutrition/parts";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { WeekBars } from "./WeekBars";

/** "Wydolność tlenowa": weekly efficiency of easy runs over 8 weeks (#2147). All numbers from core; hidden with thin data. */
export function EfficiencyTrendCard({ runs, today }: { runs: readonly EfficiencyTrendRun[]; today: string }) {
  const trend = efficiencyTrend(runs, today);
  if (!trend) return null;
  return (
    <Card testID="efficiency-trend">
      <AppText variant="title">{t("goals.trends.efficiency.title")}</AppText>
      <AppText>{t(`goals.trends.efficiency.${trend.kind}`, { pct: fmt(Math.abs(trend.changePercent), 1) })}</AppText>
      <WeekBars values={trend.weeks.map((w) => w.ef)} label={t("goals.trends.efficiency.barsLabel")} />
      <AppText variant="caption" tone="muted">
        {t("goals.trends.efficiency.note")}
      </AppText>
    </Card>
  );
}
