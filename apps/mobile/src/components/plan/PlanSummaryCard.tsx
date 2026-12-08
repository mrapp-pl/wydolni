import { useEffect, useState } from "react";
import { planSummary, planSummaryText, type PlanSummary } from "@wydolni/core/plan-summary";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { repos } from "./data";
import { ShareTextButton } from "./ShareTextButton";
import { formatDecimalTrim } from "@wydolni/core/calculators";

const km = (n: number) => formatDecimalTrim(n, 2);

/** The card itself (no data access): plan numbers from core plus the short text to share. */
export function PlanSummaryView({ summary }: { summary: PlanSummary }) {
  const text = planSummaryText(summary);
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("plan.summary.title")}
      </AppText>
      <AppText>{t("plan.summary.stats", { runs: summary.runs, km: km(summary.totalKm), longest: km(summary.longestKm), weeks: summary.weekStreak })}</AppText>
      <AppText tone="muted">{t("plan.summary.done", { done: summary.plannedDone, total: summary.plannedTotal })}</AppText>
      <AppText tone="muted">{text}</AppText>
      <ShareTextButton label={t("plan.summary.share")} text={text} />
    </Card>
  );
}

/** Shown once the last plan day is in the past and at least one run was done; same rule as the web card. */
export function PlanSummaryCard({ today }: { today: string }) {
  const [summary, setSummary] = useState<PlanSummary | null>(null);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const days = await repos.plan.all();
      const dates = days.filter((d) => d.status !== "skipped").map((d) => d.day).sort();
      if (dates.length === 0 || today <= dates.at(-1)!) return;
      const executed = await repos.plan.executed(dates[0]!, dates.at(-1)!);
      const s = planSummary(days.map((d) => ({ date: d.day, status: d.status })), executed.map((e) => ({ date: e.date, distanceKm: e.distanceKm })), today);
      if (alive && s && s.runs > 0) setSummary(s);
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [today]);
  return summary ? <PlanSummaryView summary={summary} /> : null;
}
