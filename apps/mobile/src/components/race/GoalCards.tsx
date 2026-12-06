// Phone twins of the web race hub cards "Dress rehearsal" (marathon) and "Is the goal realistic?" (3-25 km).
// Same core output and wording as the web; ranges, never a single promise; training guidance, not medical advice.

import { GOAL_CHECK_MIN_RUNS, type GoalCheck } from "@wydolni/core/goal-check";
import type { LongRunReadiness } from "@wydolni/core/long-run-readiness";
import { formatKm } from "@wydolni/core/plan-week";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayLabel } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";

const READINESS_KEY = { fits: "fits", ambitious: "ambitious", out_of_reach: "outOfReach" } as const;

export function ReadinessCard({ readiness, goalS }: { readiness: LongRunReadiness; goalS: number }) {
  const { status, range, basis } = readiness;
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("races.hub.readiness.title")}
      </AppText>
      {status === "no_data" || !range || !basis ? (
        <AppText>{t("races.hub.readiness.empty")}</AppText>
      ) : (
        <>
          <AppText>
            {t("races.hub.readiness.basis", { km: formatKm(basis.distanceKm), time: formatDuration(basis.durationS), date: dayLabel(basis.date) })}
          </AppText>
          <AppText variant="number">{t("races.hub.readiness.range", { fast: formatDuration(range.fast), slow: formatDuration(range.slow) })}</AppText>
          <AppText>{t(`races.hub.readiness.${READINESS_KEY[status]}`, { goal: formatDuration(goalS) })}</AppText>
          {readiness.suggestedGoalB !== null ? (
            <AppText>{t("races.hub.readiness.goalB", { time: formatDuration(readiness.suggestedGoalB) })}</AppText>
          ) : null}
        </>
      )}
      {readiness.skippedPaused > 0 ? (
        <AppText variant="caption" tone="muted">
          {t("races.hub.readiness.skipped", { count: readiness.skippedPaused })}
        </AppText>
      ) : null}
      <AppText variant="caption" tone="muted">
        {t("races.hub.readiness.disclaimer")}
      </AppText>
    </Card>
  );
}

export function GoalCheckCard({ check, goalS }: { check: GoalCheck; goalS: number }) {
  const { verdict, range, basis } = check;
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("races.hub.goalCheck.title")}
      </AppText>
      {verdict === "not_enough_data" || !range || !basis ? (
        <AppText>{t("races.hub.goalCheck.not_enough_data", { min: GOAL_CHECK_MIN_RUNS, count: check.usedCount })}</AppText>
      ) : (
        <>
          <AppText>
            {t("races.hub.goalCheck.basis", { km: formatKm(basis.distanceKm), time: formatDuration(basis.durationS), date: dayLabel(basis.date) })}
          </AppText>
          <AppText variant="number">{t("races.hub.goalCheck.range", { fast: formatDuration(range.fast), slow: formatDuration(range.slow) })}</AppText>
          <AppText>{t(`races.hub.goalCheck.${verdict}`, { goal: formatDuration(goalS) })}</AppText>
        </>
      )}
      {check.skippedPaused > 0 ? (
        <AppText variant="caption" tone="muted">
          {t("races.hub.goalCheck.skipped", { count: check.skippedPaused })}
        </AppText>
      ) : null}
      <AppText variant="caption" tone="muted">
        {t("races.hub.goalCheck.disclaimer")}
      </AppText>
    </Card>
  );
}
