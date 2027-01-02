// Marks of one calendar day on the phone: food share bar and one mark per kind of training. Same core helpers as the
// web calendar (`foodRing`, `daySessionMarks`); no `react-native-svg` (a new dependency is the owner's decision), so the
// "ring" is a thin bar. All of it is decoration: the words live in the spoken label of the cell. Shape carries every
// state, colour never does it alone.

import { View } from "react-native";
import { foodRing } from "@wydolni/core/day-status";
import type { DaySessionMark, NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { radius } from "@wydolni/ui-tokens";
import { AppText } from "@/components/ui/AppText";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useAppTheme } from "@/theme";

const KIND_ICON: Record<DaySessionMark["kind"], IconName> = { run: "run", strength: "strength", other: "steps" };

/** Eaten against the day target: neutral track when nothing is logged, dashed line when there is no target. */
export function FoodBarMark({ cell }: { cell: Pick<NutritionCalendarCell, "logged" | "ratio"> }) {
  const { c } = useAppTheme();
  const ring = foodRing(cell);
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: "70%", height: 4, borderRadius: radius.pill, backgroundColor: ring.state === "share" ? c.line : "transparent", borderWidth: ring.state === "share" ? 0 : 1, borderStyle: ring.state === "noTarget" ? "dashed" : "solid", borderColor: ring.state === "empty" ? c.line : c.muted, overflow: "hidden" }}>
      {ring.state === "share" ? <View style={{ width: `${Math.round(ring.fraction * 100)}%`, height: 4, backgroundColor: c.food }} /> : null}
    </View>
  );
}

/** One kind of training: a filled disc when done, only the outline while it is (or was) in the plan. */
export function SessionDot({ kind, done, size = 16 }: { kind: DaySessionMark["kind"]; done: boolean; size?: number }) {
  const { c } = useAppTheme();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width: size, height: size, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: done ? c.move : c.lineStrong, backgroundColor: done ? c.move : "transparent" }}
    >
      <Icon name={KIND_ICON[kind]} size={Math.round(size * 0.62)} color={done ? c.onAccent : c.muted} />
    </View>
  );
}

/** Training of the day; on a race day the flag stands for the run, so the row never grows. */
export function SessionDots({ cell, size }: { cell: Pick<NutritionCalendarCell, "sessions" | "races">; size?: number }) {
  const { c } = useAppTheme();
  const race = cell.races.length > 0;
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 2, minHeight: 16 }}>
      {race ? <AppText variant={size ? "title" : "caption"} style={{ color: c.move }}>⚑</AppText> : null}
      {(cell.sessions ?? [])
        .filter((s) => !(race && s.kind === "run"))
        .map((s) => (
          <SessionDot key={s.kind} kind={s.kind} done={s.state === "done"} size={size} />
        ))}
    </View>
  );
}
