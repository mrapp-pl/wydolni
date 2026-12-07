// Phone twin of the web "Plan and what was done this week" card on Trends.
// Same core output (`weekConsistency`) and wording; a neutral description, never a verdict.

import { useRouter } from "expo-router";
import { weekConsistency, weekSentenceKind } from "@wydolni/core/week-consistency";
import type { PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { toAdaptDay } from "@/components/plan/adapt";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const weekdayShort = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("pl-PL", { weekday: "short", timeZone: "UTC" });

/**
 * Hidden for a brand-new user (no plan row this week and no logged runs); with runs but no plan this week it shows
 * the calm empty state. Nothing here changes the plan.
 */
export function WeekConsistencyCard({ planRows, runDates, today }: { planRows: readonly PlanDayRow[]; runDates: readonly string[]; today: string }) {
  const router = useRouter();
  const consistency = weekConsistency(planRows.map(toAdaptDay), { weekOf: today, today, runDates });
  if (!consistency && runDates.length === 0) return null;
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("goals.trends.consistency.title")}
      </AppText>
      {consistency ? (
        <>
          <AppText>{t(`goals.trends.consistency.${weekSentenceKind(consistency)}`, { planned: consistency.planned, done: consistency.finished })}</AppText>
          {consistency.sessions.map((s) => (
            <AppText key={s.id} variant="caption">
              {`${weekdayShort(s.date)} · ${t(`goals.trends.consistency.${s.state}`)}`}
            </AppText>
          ))}
          {consistency.extraRuns > 0 ? <AppText tone="muted">{t("goals.trends.consistency.extra", { count: consistency.extraRuns })}</AppText> : null}
          <AppText variant="caption" tone="muted">
            {t("goals.trends.consistency.note")}
          </AppText>
        </>
      ) : (
        <AppText tone="muted">{t("goals.trends.consistency.empty")}</AppText>
      )}
      <Button label={t("goals.trends.consistency.openPlan")} variant="secondary" onPress={() => router.navigate("/plan")} />
    </Card>
  );
}
