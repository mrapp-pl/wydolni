import { useState } from "react";
import { View } from "react-native";
import { formatKg, type ExerciseHistoryEntry, type StrengthPrescription } from "@wydolni/core";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import { todayLocal } from "@wydolni/core/calendar";
import { exerciseHistory, formatKgChange, historyBars, oneRepMaxTrend, suggestNextLoad, weeklyDoneSets, type LoadSuggestion } from "@wydolni/core/strength-history";
import { radius, space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { TextLink } from "@/components/ui/TextLink";
import { useAppTheme } from "@/theme";

const BAR_AREA = 64;

const dayMonth = (iso: string): string => {
  const [, m, d] = warsawLocalDate(iso).split("-");
  return `${d}.${m}`;
};

const SUGGESTION_KEY: Record<Exclude<LoadSuggestion["reason"], "no_history">, MessageKey> = {
  as_planned: "strength.athlete.suggestionHold",
  easier_than_planned: "strength.athlete.suggestionUp",
  reps_missed: "strength.athlete.suggestionMissed",
  harder_than_planned: "strength.athlete.suggestionHard",
};

/** "Historia" toggle under the exercise header: last sessions' top load as bars + the suggested next load (one tap to use it). Numbers from core. */
export function ExerciseHistory({
  rx,
  history,
  usedKg,
  onUse,
}: {
  rx: StrengthPrescription;
  history: ExerciseHistoryEntry[];
  usedKg: number | null;
  onUse: (kg: number | null) => void;
}) {
  const { c } = useAppTheme();
  const [open, setOpen] = useState(false);
  if (!open) return <TextLink label={t("strength.athlete.history")} onPress={() => setOpen(true)} tone="muted" underline />;

  const points = exerciseHistory(history.filter((h) => h.log.prescriptionId !== rx.id), { exercise: rx.exercise, catalogKey: rx.catalogKey });
  const bars = historyBars(points, 6);
  const suggestion = suggestNextLoad(rx, points);
  const suggestedKg = suggestion.loadKg;
  const e1rm = oneRepMaxTrend(points);
  // This session's own ticked sets count too: the row is about the whole week.
  const weekly = weeklyDoneSets(history, { exercise: rx.exercise, catalogKey: rx.catalogKey }, todayLocal());
  const weekDate = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}`;
  const valueText = (b: (typeof bars)[number]) =>
    b.repsAtTop !== null ? t("strength.athlete.lastTimeLoadReps", { kg: formatKg(b.topLoadKg), reps: b.repsAtTop }) : formatKg(b.topLoadKg);

  return (
    <View style={{ gap: space.sm }}>
      <TextLink label={t("strength.athlete.history")} onPress={() => setOpen(false)} tone="muted" underline />
      {bars.length === 0 ? (
        <AppText tone="muted">{t("strength.athlete.historyEmpty")}</AppText>
      ) : (
        <>
          {bars.length === 1 ? <AppText tone="muted">{t("strength.athlete.historyOne")}</AppText> : null}
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`${t("strength.athlete.historyChartLabel")}: ${bars.map((b) => t("strength.athlete.historyItem", { date: dayMonth(b.loggedAt), value: valueText(b) })).join("; ")}`}
            style={{ flexDirection: "row", alignItems: "flex-end", gap: space.sm }}
          >
            {bars.map((b) => (
              <View key={b.loggedAt} style={{ flex: 1, alignItems: "center", gap: space.xs }}>
                <AppText variant="caption" tone="muted">{formatKg(b.topLoadKg)}</AppText>
                <View style={{ width: "100%", maxWidth: space.xxl, height: Math.round((BAR_AREA * b.heightPct) / 100), backgroundColor: c.ink, borderTopLeftRadius: radius.control, borderTopRightRadius: radius.control }} />
                <AppText variant="caption" tone="muted">{dayMonth(b.loggedAt)}</AppText>
              </View>
            ))}
          </View>
        </>
      )}
      {weekly.some((w) => w.sets > 0) ? (
        <View style={{ gap: space.xs }}>
          <AppText
            accessibilityLabel={t("strength.athlete.weeklySetsLabel", {
              weeks: weekly.map((w) => t("strength.athlete.weeklySetsWeek", { date: weekDate(w.weekStart), sets: w.sets })).join(", "),
            })}
          >
            {t("strength.athlete.weeklySets", { values: weekly.map((w) => w.sets).join(" · ") })}
          </AppText>
          <AppText variant="caption" tone="muted">{t("strength.athlete.weeklySetsHelp")}</AppText>
        </View>
      ) : null}
      {e1rm ? (
        <View style={{ gap: space.xs }}>
          <AppText>
            {e1rm.changeKg !== null && e1rm.weeks !== null
              ? t("strength.athlete.e1rmTrend", { kg: formatKg(e1rm.latestKg), change: formatKgChange(e1rm.changeKg), weeks: e1rm.weeks })
              : t("strength.athlete.e1rm", { kg: formatKg(e1rm.latestKg) })}
          </AppText>
          <AppText variant="caption" tone="muted">{t("strength.athlete.e1rmHelp")}</AppText>
        </View>
      ) : null}
      {suggestedKg !== null && suggestion.reason !== "no_history" ? (
        <View style={{ gap: space.sm }}>
          <AppText>{t(SUGGESTION_KEY[suggestion.reason], { kg: formatKg(suggestedKg) })}</AppText>
          {usedKg === suggestedKg ? (
            <Button variant="ghost" label={t("strength.athlete.suggestionUndo")} onPress={() => onUse(null)} />
          ) : (
            <Button variant="secondary" label={t("strength.athlete.suggestionUse", { kg: formatKg(suggestedKg) })} onPress={() => onUse(suggestedKg)} />
          )}
        </View>
      ) : null}
      {usedKg !== null && usedKg !== suggestedKg ? <AppText variant="caption" tone="muted">{t("strength.athlete.suggestionUsed", { kg: formatKg(usedKg) })}</AppText> : null}
    </View>
  );
}
