"use client";

import { useEffect, useState } from "react";
import { isModuleVisible, effectiveModules } from "@wydolni/core/app-modules";
import type { LastMealBefore } from "@wydolni/core/training-meals";
import type { ActivityRow } from "@wydolni/data/activities";
import type { MealType } from "@wydolni/data/nutrition";
import { loadLastMealBefore } from "@wydolni/data/training-meals";
import { t } from "@wydolni/ui-tokens/i18n";
import { durationLabel } from "@/components/plan/format";
import { getStore } from "@/lib/data";
import { useModules } from "@/lib/modules";
import { useUserType } from "@/lib/user-type";

/**
 * The user's own last timed meal before this run (#2207): a fact, no verdict. Never rendered in the coach's view; hidden
 * with the nutrition module off, without the nutrition consent and when no meal in the 8 hours before has a time.
 */
export function LastMealLine({ activity }: { activity: ActivityRow }) {
  const on = isModuleVisible(effectiveModules(useModules(), useUserType()), "nutrition");
  const [loaded, setLoaded] = useState<{ id: string; meal: LastMealBefore<MealType> | null } | null>(null);
  const { id, sport, source, started_at, local_date } = activity;

  useEffect(() => {
    if (!on) return;
    let alive = true;
    loadLastMealBefore(getStore(), { sport, source, started_at, local_date }).then(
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
  const params = { duration: durationLabel(meal.minutesBefore * 60), meal: t(`nutrition.meals.types.${meal.mealType}`) };
  return <p className="text-sm text-muted">{meal.kcal === null ? t("journal.detail.lastMealNoKcal", params) : t("journal.detail.lastMeal", { ...params, kcal: meal.kcal.toLocaleString("pl-PL") })}</p>;
}
