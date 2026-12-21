import { View } from "react-native";
import { addDays } from "@wydolni/core/calendar";
import { loadSeries, loadStatus, WARMUP_DAYS } from "@wydolni/core/training-load";
import { withoutJournalDuplicates } from "@wydolni/core/strength-load";
import { weekMonotony } from "@wydolni/core/training-monotony";
import { weeklyBarsLabel, weeklyMeans } from "@wydolni/core/trends";
import { toLoadActivity, type ActivityRow } from "@wydolni/data/activities";
import { useStrengthLoad } from "@/components/strength/useStrengthLoad";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { WeekBars } from "@/components/goals/WeekBars";
import { fmt } from "@/components/nutrition/parts";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";

/** Shown period (days): 12 weeks, same as the web card. */
const RANGE_DAYS = 84;

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmt(Math.abs(v), 0)}`;

/** "Form and fatigue": three numbers, the plain-language state from core and 12 weekly bars. Maths only in core. */
export function LoadCard({ rows, today }: { rows: readonly ActivityRow[]; today: string }) {
  const journal = rows.map(toLoadActivity);
  const strength = withoutJournalDuplicates(useStrengthLoad(RANGE_DAYS + WARMUP_DAYS), journal);
  const series = loadSeries([...journal, ...strength], addDays(today, -(RANGE_DAYS - 1)), today);
  const status = loadStatus(series);
  const showNumbers = status.state !== "noData";
  const monotony = showNumbers ? weekMonotony(series.points.map((p) => p.load)) : null;
  const bars = (key: "fitness" | "fatigue") => {
    const weekly = weeklyMeans(series.points.map((p) => p[key]));
    return { weekly, label: weeklyBarsLabel(weekly, { format: (v) => fmt(v, 0), noData: "–", item: (n, v) => `${n}: ${v}`, whole: (w) => `${t(`journal.load.${key}`)}: ${w}` }) };
  };
  return (
    <Card>
      <AppText variant="title">{t("journal.load.title")}</AppText>
      <AppText tone="muted">{t("journal.load.lead")}</AppText>
      {showNumbers ? (
        <>
          {(["fitness", "fatigue", "form"] as const).map((key) => (
            <View key={key} style={{ flexDirection: "row", justifyContent: "space-between", gap: space.sm }}>
              <AppText>{t(`journal.load.${key}`)} ({t(`journal.load.${key}Hint`)})</AppText>
              <AppText variant="title">{key === "form" ? signed(status.form) : fmt(status[key], 0)}</AppText>
            </View>
          ))}
        </>
      ) : null}
      <AppText>{t(`journal.load.state.${status.state}`)}</AppText>
      {monotony ? (
        <AppText testID="load-monotony">
          {monotony.monotony === null ? t("journal.load.monotony.evenFlat") : t(`journal.load.monotony.${monotony.label}`, { value: fmt(monotony.monotony, 1) })}
        </AppText>
      ) : null}
      {status.spike ? <AppText tone="muted">{t("journal.load.spike")}</AppText> : null}
      {showNumbers
        ? (["fitness", "fatigue"] as const).map((key) => {
            const b = bars(key);
            return (
              <View key={key} style={{ gap: space.xs }}>
                <AppText variant="caption" tone="muted">{t(`journal.load.${key}`)}</AppText>
                <WeekBars values={b.weekly} label={b.label} />
              </View>
            );
          })
        : null}
      <AppText variant="caption" tone="muted">{t("journal.load.note")}</AppText>
    </Card>
  );
}
