import { useEffect, useState } from "react";
import { View } from "react-native";
import { HABIT_DEFAULTS, stepsWeekView, type StepsWeekView } from "@wydolni/core/habits";
import { createGoalsRepo } from "@wydolni/data/goals";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { addDays } from "@wydolni/core/calendar";
import { radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { useAppTheme } from "@/theme";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { dayLabel, weekdayShort } from "./format";

const wellness = createWellnessRepo(store);
const goals = createGoalsRepo(store);
const HEIGHT = 96;

const fmtSteps = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

/**
 * Steps of the last 7 days as columns with a goal line (parity with the web card). Health data: the caller renders it
 * only with the health consent; it stays hidden until at least one of the days has a steps record.
 */
export function StepsWeekCard({ today }: { today: string }) {
  const { c } = useAppTheme();
  const [view, setView] = useState<StepsWeekView | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [rows, goal] = await Promise.all([wellness.range(addDays(today, -6), today), goals.activeOf("steps")]);
        if (alive) setView(stepsWeekView(rows, today, goal?.target_value ?? HABIT_DEFAULTS.steps));
      } catch {
        // optional card: without data it stays hidden
      }
    })();
    return () => {
      alive = false;
    };
  }, [today]);

  if (!view || view.average === null) return null;
  return (
    <Card>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space.sm }}>
        <AppText variant="title">{t("dashboard.week.steps")}</AppText>
        <AppText variant="label">{t("dashboard.tiles.steps.avg", { steps: fmtSteps(view.average) })}</AppText>
      </View>
      <View style={{ height: HEIGHT + 20 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.xs, height: HEIGHT }}>
          {view.columns.map((col) => (
            <View
              key={col.day}
              accessible
              accessibilityLabel={col.steps !== null ? t("dashboard.week.stepsTip", { day: dayLabel(col.day), steps: fmtSteps(col.steps) }) : t("dashboard.week.stepsNone", { day: dayLabel(col.day) })}
              style={{ flex: 1, alignItems: "stretch", justifyContent: "flex-end", height: HEIGHT }}
            >
              <View
                style={{
                  height: col.fraction === null ? 2 : Math.max(2, col.fraction * HEIGHT),
                  borderRadius: radius.control / 2,
                  backgroundColor: col.fraction === null ? c.line : col.day === today ? c.move : c.move + "99",
                }}
              />
            </View>
          ))}
        </View>
        {view.targetFraction !== null ? (
          <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: "absolute", left: 0, right: 0, bottom: 20 + view.targetFraction * HEIGHT, height: 1, backgroundColor: c.muted }} />
        ) : null}
        <View style={{ flexDirection: "row", gap: space.xs, marginTop: space.xs }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {view.columns.map((col) => (
            <AppText key={col.day} variant="caption" tone={col.day === today ? "ink" : "muted"} style={{ flex: 1, textAlign: "center" }}>
              {weekdayShort(col.day).replace(".", "")}
            </AppText>
          ))}
        </View>
      </View>
      {view.target !== null ? <AppText variant="caption" tone="muted">{t("dashboard.week.stepsGoalLine", { steps: fmtSteps(view.target) })}</AppText> : null}
    </Card>
  );
}
