import { useEffect, useState } from "react";
import type { LastMealBefore } from "@wydolni/core/last-meal-before";
import { formatHoursMinutes } from "@wydolni/core/time";
import { lastMealBeforeRun } from "@wydolni/data/last-meal-before";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { useConsents } from "@/components/legal/useConsents";
import { AppText } from "@/components/ui/AppText";
import { store } from "@/lib/data";
import { useModules } from "@/lib/modules";

/**
 * Run detail (#2207): "Ostatni posiłek 2 h 10 min przed startem (Obiad, 650 kcal)." — a fact from the user's own timed
 * meals (same core helper as the web). Hidden with the nutrition module off or without the nutrition consent.
 */
export function LastMealLine({ startedAt }: { startedAt: string }) {
  const { modules, ready } = useModules();
  const { states } = useConsents();
  const allowed = ready && modules.includes("nutrition") && states?.nutrition_data.granted === true;
  const [meal, setMeal] = useState<LastMealBefore | null>(null);
  useEffect(() => {
    if (!allowed) return;
    let alive = true;
    lastMealBeforeRun(store, startedAt).then(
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
    <AppText variant="caption" tone="muted">
      {meal.kcal === null ? t("journal.detail.lastMealNoKcal", params) : t("journal.detail.lastMeal", { ...params, kcal: meal.kcal })}
    </AppText>
  );
}
