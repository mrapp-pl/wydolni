// Dane celów, nawyków i trendów na telefonie (AsyncStorage); wyliczenia tylko przez @wydolni/core.

import { addDays, startOfWeek } from "@wydolni/core/calendar";
import type { WeightGoalPlan } from "@wydolni/core/goal-plan";
import type { WeightDirection } from "@wydolni/core/goals";
import { type GoalWeek, loadGoalWeek, weightGoalPlanForWeek } from "@wydolni/data/goal-energy";
import { createGoalsRepo, directionOf, GOAL_KIND_DB, type GoalRow } from "@wydolni/data/goals";
import { createHabitsRepo, type HabitStatus } from "@wydolni/data/habits";
import { createTrendsReader, type TrendData } from "@wydolni/data/trends";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { repos as planRepos } from "@/components/plan/data";
import { store } from "@/lib/data";

/** 26 tygodni trendów + 35 dni na okno adaptacyjnego TDEE. */
export const HISTORY_DAYS = 26 * 7 + 35;

export const goalRepos = {
  goals: createGoalsRepo(store),
  habits: createHabitsRepo(store),
  trends: createTrendsReader(store),
  wellness: createWellnessRepo(store),
};

export interface GoalsData {
  data: TrendData;
  /** bieżący tydzień tak, jak liczy go Żywienie — do realnego terminu celu wagowego */
  week: GoalWeek;
  active: GoalRow[];
  habits: HabitStatus[];
  weekKm: number;
  weight: { row: GoalRow; direction: WeightDirection; plan: WeightGoalPlan } | null;
}

export async function loadGoals(today: string): Promise<GoalsData> {
  const monday = startOfWeek(today);
  const [data, week, active, habits, executed] = await Promise.all([
    goalRepos.trends.load(addDays(today, -HISTORY_DAYS), today, today),
    loadGoalWeek(store, today),
    goalRepos.goals.active(),
    goalRepos.habits.statusFor(today, addDays(today, -365)),
    planRepos.plan.executed(monday, addDays(monday, 6)),
  ]);
  const row = active.find((g) => g.kind === GOAL_KIND_DB.weight) ?? null;
  const direction = row ? directionOf(row) : null;
  const weight =
    row && direction
      ? {
          row,
          direction,
          // termin „przy celu kalorii” z deficytu, który realnie wychodzi z celów dnia w Żywieniu
          plan: weightGoalPlanForWeek(
            {
              goal: { direction, startKg: row.start_value ?? row.target_value, targetKg: row.target_value, ratePctPerWeek: row.rate_pct_per_week },
              days: data.days,
              body: data.body,
              today,
            },
            week,
          ),
        }
      : null;
  return { data, week, active, habits, weekKm: executed.reduce((sum, e) => sum + e.distanceKm, 0), weight };
}
