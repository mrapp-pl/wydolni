// How recent the last long run and hard session are, next to the plan's last ones (#2421). Numbers from core.

import { View } from "react-native";
import { formatKm } from "@wydolni/core/plan-week";
import { KEY_SESSION_WINDOW_DAYS, type KeySessionLine, type RaceKeySessions } from "@wydolni/core/race-key-sessions";
import { RECOVERY_MEAL } from "@wydolni/core/recovery-meal";
import { space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { dayLabel } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";

function KeySessionRow({ label, line }: { label: string; line: KeySessionLine }) {
  const { last, planned } = line;
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      {last ? (
        <>
          <AppText variant="number">
            {last.daysAgo === 0 ? t("races.hub.keySessions.today") : last.daysAgo === 1 ? t("races.hub.keySessions.yesterday") : tp("races.hub.keySessions.ago", last.daysAgo)}
          </AppText>
          <AppText>{t("races.hub.keySessions.detail", { date: dayLabel(last.date), km: formatKm(last.distanceKm) })}</AppText>
        </>
      ) : (
        <AppText>{t("races.hub.keySessions.none", { weeks: KEY_SESSION_WINDOW_DAYS / 7 })}</AppText>
      )}
      {planned ? (
        <AppText variant="caption" tone="muted">
          {tp("races.hub.keySessions.planned", planned.daysBeforeRace, { date: dayLabel(planned.date) })}
        </AppText>
      ) : null}
    </View>
  );
}

export function KeySessionsCard({ sessions }: { sessions: RaceKeySessions }) {
  return (
    <Card testID="race-key-sessions">
      <AppText variant="title" accessibilityRole="header">
        {t("races.hub.keySessions.title")}
      </AppText>
      <KeySessionRow label={t("races.hub.keySessions.long")} line={sessions.long} />
      <KeySessionRow label={t("races.hub.keySessions.hard")} line={sessions.hard} />
      <AppText variant="caption" tone="muted">
        {t("races.hub.keySessions.note", { longMin: RECOVERY_MEAL.longMin, longKm: RECOVERY_MEAL.longKm, rpe: RECOVERY_MEAL.hardRpe, hardMin: RECOVERY_MEAL.hardMinMin })}
      </AppText>
    </Card>
  );
}
