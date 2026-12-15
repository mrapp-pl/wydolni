import { efficiencyTrend, type EfficiencyTrendRun } from "@wydolni/core/efficiency-factor";
import { weeklyBarsView } from "@wydolni/core/trends";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt } from "@/components/nutrition/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";

const BAR_W = 14;
const GAP = 4;
const H = 48;

/** "Wydolność tlenowa": weekly efficiency of easy runs over 8 weeks (#2147). All numbers from core; hidden with thin data. */
export function EfficiencyTrendCard({ runs, today }: { runs: readonly EfficiencyTrendRun[]; today: string }) {
  const trend = efficiencyTrend(runs, today);
  if (!trend) return null;
  const view = weeklyBarsView(trend.weeks.map((w) => w.ef));
  const width = trend.weeks.length * (BAR_W + GAP) - GAP;
  const pct = fmt(Math.abs(trend.changePercent), 1);
  return (
    <Card className="flex flex-col gap-2" data-testid="efficiency-trend">
      <SectionTitle>{t("goals.trends.efficiency.title")}</SectionTitle>
      <p className="text-md text-ink">{t(`goals.trends.efficiency.${trend.kind}`, { pct })}</p>
      <svg role="img" aria-label={t("goals.trends.efficiency.barsLabel")} viewBox={`0 0 ${width} ${H}`} preserveAspectRatio="xMinYMax meet" className="h-12 w-full max-w-xs">
        {view.fractions.map((f, i) => {
          const h = f === null ? 2 : 8 + f * (H - 8);
          const last = i === view.fractions.length - 1;
          return <rect key={trend.weeks[i]?.weekStart ?? i} x={i * (BAR_W + GAP)} y={H - h} width={BAR_W} height={h} rx={2} className={f === null ? "text-line" : last ? "text-accent" : "text-muted"} fill="currentColor" />;
        })}
      </svg>
      <p className="text-sm text-muted">{t("goals.trends.efficiency.note")}</p>
    </Card>
  );
}
