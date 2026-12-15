import { readinessHistory, wellnessFromTrendDays } from "@wydolni/core/readiness";
import type { TrendDay } from "@wydolni/core/trends";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayMonth } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";

const TONE = { normal: "bg-accent", easy: "bg-warn", rest: "bg-rest" } as const;

/** 14 days of recomputed readiness (#2174): one marker per day, label on every marker; hidden without any verdict. */
export function ReadinessHistoryStrip({ days, runs, today }: { days: readonly TrendDay[]; runs: readonly { date: string; durationS: number }[]; today: string }) {
  const history = readinessHistory(wellnessFromTrendDays(days), runs, today);
  if (history.every((h) => h.verdict === null)) return null;
  const label = (h: (typeof history)[number]) =>
    t("goals.trends.readinessHistory.day", { day: dayMonth(h.day), verdict: h.verdict ? t(`dashboard.readiness.verdict.${h.verdict}`) : t("goals.trends.readinessHistory.none") });
  const legend = (["normal", "easy", "rest"] as const).map((v) => (
    <span key={v} className="inline-flex items-center gap-1">
      <span aria-hidden className={`inline-block size-3 rounded-sm ${TONE[v]}`} />
      {t(`dashboard.readiness.verdict.${v}`)}
    </span>
  ));
  return (
    <Card className="flex flex-col gap-2" data-testid="readiness-history">
      <SectionTitle>{t("goals.trends.readinessHistory.title")}</SectionTitle>
      <ol className="grid gap-1" aria-label={t("goals.trends.readinessHistory.listLabel")} style={{ gridTemplateColumns: "repeat(14, minmax(0, 1fr))" }}>
        {history.map((h) => (
          <li key={h.day} title={label(h)} aria-label={label(h)} className={`h-6 rounded-sm ${h.verdict ? TONE[h.verdict] : "bg-line"}`} />
        ))}
      </ol>
      <div className="flex justify-between text-sm text-muted" aria-hidden>
        <span>{dayMonth(history[0]!.day)}</span>
        <span>{dayMonth(history[history.length - 1]!.day)}</span>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink">{legend}</p>
      <p className="text-sm text-muted">{t("goals.trends.readinessHistory.note")}</p>
    </Card>
  );
}
