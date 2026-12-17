"use client";

import { startOfMonth } from "@wydolni/core/calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { DayStatusStrip } from "@/components/nutrition/DayStatusStrip";
import { useMonthData } from "@/components/nutrition/calendar-model";
import type { useRepos } from "@/components/nutrition/model";
import { SkeletonBlock } from "@/components/ui/Skeleton";

/**
 * One-line "today" status on the panel home: food, training (and with consent weight, sleep), each with a shape and a
 * word. Same core model and cell as the calendar day sheet (`dayStatusItems`); a fixed-height skeleton while loading.
 * If the month fails to load, the strip is left out: it is only a summary and the cards below show their own errors.
 * The dashboard remounts it (`key`) after each reload, so a meal or water added on Today shows up here too.
 */
export function TodayStatusStrip({ repos, today, health }: { repos: ReturnType<typeof useRepos>; today: string; health: boolean }) {
  const { data, error } = useMonthData(repos, startOfMonth(today), health, today);
  const cell = data?.weeks.flat().find((c) => c.date === today) ?? null;
  if (error) return null;
  return (
    <section aria-label={t("dashboard.todayStatus.label")} className="min-h-6">
      {cell ? <DayStatusStrip cell={cell} health={health} /> : <SkeletonBlock className="h-5 w-3/4 max-w-sm" />}
    </section>
  );
}
