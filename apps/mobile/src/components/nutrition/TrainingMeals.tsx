import { View } from "react-native";
import { formatClockMinutes } from "@wydolni/core/daylight";
import type { RecoveryWindow } from "@wydolni/core/recovery-meal";
import type { DaySession, TrainingMeals } from "@wydolni/data/training-meals";
import { radius, space } from "@wydolni/ui-tokens";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { useAppTheme } from "@/theme";

const sportName = (s: DaySession) => t(`journal.sport.${s.sport}` as MessageKey);

/** One muted line on the nutrition day: carbs eaten 1–4 h before the long or hard session. A fact, no verdict. */
export function PreSessionLine({ data }: { data: NonNullable<TrainingMeals["preSession"]> }) {
  const text = t(`nutrition.preSession.${data.status}`, { sport: sportName(data.session).toLowerCase(), time: formatClockMinutes(data.session.startMin), carbs: data.carbsG ?? 0 });
  const incomplete = data.incomplete > 0 && data.status !== "noTimes" ? ` ${tp("nutrition.preSession.incomplete", data.incomplete)}` : "";
  return (
    <AppText variant="caption" tone="muted">
      {text + incomplete}
    </AppText>
  );
}

/** A long or hard session on the meal timeline: when it was and until when meals count as "after training". */
export function TimelineSession({ window: w, timed }: { window: RecoveryWindow<DaySession>; timed: boolean }) {
  const { c } = useAppTheme();
  return (
    <View style={{ gap: space.xs, backgroundColor: c.zebra, borderRadius: radius.control, padding: space.md }}>
      <AppText variant="label" accessibilityRole="header">
        {t("nutrition.meals.timeline.session", { sport: sportName(w.session), from: formatClockMinutes(w.startMin), to: formatClockMinutes(w.sessionEndMin) })}
      </AppText>
      {!timed ? (
        <AppText variant="caption" tone="muted">
          {t("nutrition.meals.timeline.sessionNoTimes")}
        </AppText>
      ) : w.shownEndMin !== null ? (
        <AppText variant="caption" tone="muted">
          {t("nutrition.meals.timeline.sessionWindow", { until: w.shownEndMin === 1440 ? "24:00" : formatClockMinutes(w.shownEndMin) })}
        </AppText>
      ) : null}
    </View>
  );
}
