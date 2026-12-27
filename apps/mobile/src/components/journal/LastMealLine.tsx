import { useEffect, useState } from "react";
import { approxDuration } from "@wydolni/core/time";
import type { LastMealBefore } from "@wydolni/core/training-meals";
import type { ActivityRow } from "@wydolni/data/activities";
import type { MealType } from "@wydolni/data/nutrition";
import { loadLastMealBefore } from "@wydolni/data/training-meals";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { store } from "@/lib/data";
import { useModuleOn } from "@/lib/modules";
import { formatDecimal } from "./format";

function durationText(minutes: number): string {
  const d = approxDuration(minutes * 60, 1);
  if (!d) return "";
  if (d.hours === 0) return t("plan.week.minutes", { min: d.minutes });
  return d.minutes === 0 ? t("plan.week.hours", { h: d.hours }) : t("plan.week.hoursMinutes", { h: d.hours, min: d.minutes });
}

/**
 * The user's own last timed meal before this run (#2207, same rule and strings as the web line): a fact, no verdict.
 * Hidden with the nutrition module off, without the nutrition consent and when no meal in the 8 hours before has a time.
 */
export function LastMealLine({ activity }: { activity: ActivityRow }) {
  const { on } = useModuleOn("nutrition");
  const [loaded, setLoaded] = useState<{ id: string; meal: LastMealBefore<MealType> | null } | null>(null);
  const { id, sport, source, started_at, local_date } = activity;

  useEffect(() => {
    if (!on) return;
    let alive = true;
    loadLastMealBefore(store, { sport, source, started_at, local_date }).then(
      (meal) => {
        if (alive) setLoaded({ id, meal });
      },
      () => undefined, // extra fact only: a failed read leaves the run detail as it was
    );
    return () => {
      alive = false;
    };
  }, [on, id, sport, source, started_at, local_date]);

  const meal = on && loaded?.id === id ? loaded.meal : null;
  if (!meal) return null;
  const params = { duration: durationText(meal.minutesBefore), meal: t(`nutrition.meals.types.${meal.mealType}`) };
  return (
    <AppText variant="caption" tone="muted">
      {meal.kcal === null ? t("journal.detail.lastMealNoKcal", params) : t("journal.detail.lastMeal", { ...params, kcal: formatDecimal(meal.kcal, 0) })}
    </AppText>
  );
}
