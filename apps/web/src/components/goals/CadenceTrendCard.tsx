import { cadenceTrend, type CadenceTrendRun } from "@wydolni/core/cadence-trend";
import { weeklyBarsView } from "@wydolni/core/trends";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";

const BAR_W = 14;
const GAP = 4;
const H = 48;

/** "Kadencja w spokojnych biegach": weekly median cadence over 8 weeks (#2166). Numbers from core; hidden with thin data. */
export function CadenceTrendCard({ runs, today }: { runs: readonly CadenceTrendRun[]; today: string }) {
  const trend = cadenceTrend(runs, today);
  if (!trend) return null;
  const view = weeklyBarsView(trend.weeks.map((w) => w.spm));
  const width = trend.weeks.length * (BAR_W + GAP) - GAP;
  const kind = trend.change > 0 ? "up" : trend.change < 0 ? "down" : "same";
  return (
    <Card className="flex flex-col gap-2" data-testid="cadence-trend">
      <SectionTitle>{t("goals.trends.cadence.title")}</SectionTitle>
      <p className="text-md text-ink">{t(`goals.trends.cadence.${kind}`, { spm: trend.currentSpm, n: Math.abs(trend.change) })}</p>
      <svg role="img" aria-label={t("goals.trends.cadence.barsLabel")} viewBox={`0 0 ${width} ${H}`} preserveAspectRatio="xMinYMax meet" className="h-12 w-full max-w-xs">
        {view.fractions.map((f, i) => {
          const h = f === null ? 2 : 8 + f * (H - 8);
          const last = i === view.fractions.length - 1;
          return <rect key={trend.weeks[i]?.weekStart ?? i} x={i * (BAR_W + GAP)} y={H - h} width={BAR_W} height={h} rx={2} className={f === null ? "text-line" : last ? "text-accent" : "text-muted"} fill="currentColor" />;
        })}
      </svg>
      <p className="text-sm text-muted">{t("goals.trends.cadence.note")}</p>
    </Card>
  );
}
