"use client";

import { useEffect, useState } from "react";
import { effectiveModules } from "@wydolni/core";
import type { LastMealBefore } from "@wydolni/core/last-meal-before";
import { formatHoursMinutes } from "@wydolni/core/time";
import { lastMealBeforeRun } from "@wydolni/data/last-meal-before";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { useConsents } from "@/components/legal/useConsents";
import { getStore } from "@/lib/data";
import { useModules } from "@/lib/modules";
import { useUserType } from "@/lib/user-type";

/**
 * Run detail (#2207): "Ostatni posiłek 2 h 10 min przed startem (Obiad, 650 kcal)." — a fact from the user's own timed
 * meals, never a verdict. Hidden with the nutrition module off or without the nutrition consent; reads only on this
 * device/account, nothing goes to AI (also for Strava-sourced runs).
 */
export function LastMealLine({ startedAt }: { startedAt: string }) {
  const nutritionOn = effectiveModules(useModules(), useUserType()).includes("nutrition");
  const { states } = useConsents();
  const allowed = nutritionOn && states?.nutrition_data.granted === true;
  const [meal, setMeal] = useState<LastMealBefore | null>(null);
  useEffect(() => {
    if (!allowed) return;
    let alive = true;
    lastMealBeforeRun(getStore(), startedAt).then(
      (found) => alive && setMeal(found),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [allowed, startedAt]);
  if (!allowed || meal === null) return null;
  const params = { time: formatHoursMinutes(meal.minutesBefore), meal: t(`nutrition.meals.types.${meal.mealType}` as MessageKey) };
  return (
    <p className="text-sm text-muted tabular-nums" data-testid="last-meal-line">
      {meal.kcal === null ? t("journal.detail.lastMealNoKcal", params) : t("journal.detail.lastMeal", { ...params, kcal: meal.kcal })}
    </p>
  );
}
