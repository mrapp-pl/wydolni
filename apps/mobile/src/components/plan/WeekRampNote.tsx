// Plan tab hint: "ramping fast" / "lighter" for the plan week in progress (rules in core `week-ramp-tag`, loader in data).
// Reads only the user's own activities and plan rows; guidance only, the plan is never changed. Silent on any failure.

import { useEffect, useMemo, useState } from "react";
import { startOfWeek } from "@wydolni/core/calendar";
import { createNutritionRepo } from "@wydolni/data/nutrition";
import { type WeekRampInfo, loadWeekRampInfo } from "@wydolni/data/week-ramp-load";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { store } from "@/lib/data";

/** Shown only for the current plan week: its history is the finished weeks before it. */
export function WeekRampNote({ weekStart, today }: { weekStart: string; today: string }) {
  const nutrition = useMemo(() => createNutritionRepo(store), []);
  const current = weekStart === startOfWeek(today);
  const [state, setState] = useState<{ weekStart: string; tag: WeekRampInfo | null } | null>(null);
  useEffect(() => {
    if (!current) return;
    let cancelled = false;
    loadWeekRampInfo(nutrition, weekStart).then(
      (tag) => {
        if (!cancelled) setState({ weekStart, tag });
      },
      () => {
        if (!cancelled) setState({ weekStart, tag: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [nutrition, weekStart, current]);
  if (!current || state?.weekStart !== weekStart || !state.tag) return null;
  return (
    <Card>
      <AppText testID="week-ramp-tag">{t(`nutrition.calendar.rampTag.${state.tag.tag}`)}</AppText>
      {state.tag.changePct !== null ? <AppText testID="week-ramp-change">{t("nutrition.calendar.rampTag.change", { sign: state.tag.changePct > 0 ? "+" : "−", pct: String(Math.abs(state.tag.changePct)) })}</AppText> : null}
    </Card>
  );
}
