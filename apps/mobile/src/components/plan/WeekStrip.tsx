import { View } from "react-native";
import { trainingMarker } from "@wydolni/core/nutrition-calendar";
import { weekdayShort } from "@wydolni/core/calendar";
import { radius, space } from "@wydolni/ui-tokens";
import { AppText } from "@/components/ui/AppText";
import { Icon } from "@/components/ui/Icon";
import { useAppTheme } from "@/theme";

const MARK = 22;

export interface WeekStripDay {
  date: string;
  planned: boolean;
  done: boolean;
}

/**
 * Seven days at a glance: a filled disc with a tick = done, an outline = in the plan, a small dot = no run.
 * Decoration next to the week's numbers, which say the same in words; hidden from the screen reader.
 */
export function WeekStrip({ days, today }: { days: readonly WeekStripDay[]; today: string }) {
  const { c } = useAppTheme();
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: "row", gap: space.xs }}>
      {days.map((d) => {
        const mark = trainingMarker(d.date, { trained: d.done, trainingPlanned: d.planned }, today);
        const now = d.date === today;
        return (
          <View key={d.date} style={{ flex: 1, minWidth: 0, alignItems: "center", gap: space.xs, paddingVertical: space.sm, borderRadius: radius.control, backgroundColor: now ? c.accentSoft : "transparent" }}>
            <AppText variant="caption" tone={now ? "ink" : "muted"} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {weekdayShort(d.date).replace(".", "")}
            </AppText>
            <View style={{ width: MARK, height: MARK, alignItems: "center", justifyContent: "center" }}>
              {mark === "done" ? (
                <View style={{ width: MARK, height: MARK, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: c.move }}>
                  <Icon name="check" size={14} color={c.onAccent} />
                </View>
              ) : mark ? (
                <View style={{ width: MARK, height: MARK, borderRadius: radius.pill, borderWidth: 2, borderStyle: mark === "missed" ? "dashed" : "solid", borderColor: mark === "missed" ? c.lineStrong : c.move }} />
              ) : (
                <View style={{ width: 6, height: 6, borderRadius: radius.pill, backgroundColor: c.lineStrong }} />
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}
