// Phone twin of the web "No entry this week" card on Trends: same core output (`weekMissed`) and wording.
// A calm suggestion only; nothing changes in the plan from here.

import { useRouter } from "expo-router";
import { loggedRunDates, missedSentenceKind, weekMissed } from "@wydolni/core/week-missed";
import type { PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt } from "@/components/nutrition/parts";
import { toAdaptDay } from "@/components/plan/adapt";
import { dayLabel } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

type RunRow = { date: string; distanceKm: number; durationS: number };

/** Hidden when the week matches the plan so far (no missed session). */
export function WeekMissedCard({ planRows, runs, today }: { planRows: readonly PlanDayRow[]; runs: readonly RunRow[]; today: string }) {
  const router = useRouter();
  const missed = weekMissed(planRows.map(toAdaptDay), { today, doneDates: loggedRunDates(runs) });
  if (missed.length === 0) return null;
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("goals.trends.missed.title")}
      </AppText>
      <AppText tone="muted">{t("goals.trends.missed.lead")}</AppText>
      {missed.map((m) => (
        <AppText key={m.id}>
          {t(`goals.trends.missed.${missedSentenceKind(m)}`, { day: dayLabel(m.date), km: fmt(m.distanceKm, 1), minutes: Math.round(m.durationS / 60), to: m.toDate ? dayLabel(m.toDate) : "" })}
        </AppText>
      ))}
      <Button label={t("goals.trends.missed.open")} variant="secondary" onPress={() => router.navigate("/plan")} />
    </Card>
  );
}
