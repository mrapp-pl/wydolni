// Details of one calendar day for the day sheet: the planned rows (with the coach's note), the logged activities, the sum of
// the meals and, only with the health-data consent, the stored weight and sleep. The day's own rows only; sums come from core.

import { type Nutrients, mealTotals } from "@wydolni/core/meals";
import type { MonthRepos } from "./nutrition-calendar-load";
import type { ActivityRow, PlanDayRow } from "./plan";

export interface CalendarDayDetail {
  day: string;
  /** plan rows in their order on the day */
  plan: PlanDayRow[];
  /** logged activities, earliest first */
  activities: ActivityRow[];
  /** null = no meal logged, or no nutrition consent (nothing is read) */
  meals: Nutrients | null;
  /** null without the consent (nothing is read) */
  body: { weightKg: number | null; sleepMinutes: number | null } | null;
}

export async function loadCalendarDay(repos: Pick<MonthRepos, "nutrition" | "wellness">, day: string, health: boolean, food = true): Promise<CalendarDayDetail> {
  const [plan, activities, meals, wellness] = await Promise.all([
    repos.nutrition.planDaysBetween(day, day),
    repos.nutrition.activitiesBetween(day, day),
    food ? repos.nutrition.mealsBetween(day, day) : Promise.resolve([]),
    health ? repos.wellness.range(day, day) : Promise.resolve([]),
  ]);
  const row = wellness[0];
  return {
    day,
    plan: [...(plan ?? [])].sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at)),
    activities: [...(activities ?? [])].sort((a, b) => a.started_at.localeCompare(b.started_at)),
    meals: meals.length > 0 ? mealTotals(meals) : null,
    body: health ? { weightKg: row?.weight_kg ?? null, sleepMinutes: row?.sleep_minutes ?? null } : null,
  };
}
