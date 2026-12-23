"use client";

// Wczytanie danych celów, nawyków i trendów z magazynu lokalnego; wszystkie wyliczenia przez @wydolni/core.

import { addDays, startOfWeek } from "@wydolni/core/calendar";
import type { WeightGoalPlan } from "@wydolni/core/goal-plan";
import type { WeightDirection } from "@wydolni/core/goals";
import { GOAL_HISTORY_DAYS, type GoalWeek, loadGoalWeek, weightGoalPlanForWeek } from "@wydolni/data/goal-energy";
import { createConsentsRepo, grantedFrom } from "@wydolni/data/consents";
import type { GrantedConsents } from "@wydolni/core/consent-scope";
import { createGoalsRepo, directionOf, type GoalRow } from "@wydolni/data/goals";
import { createHabitsRepo, type HabitStatus } from "@wydolni/data/habits";
import { createTrendsReader, type TrendData } from "@wydolni/data/trends";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { getStore } from "@/lib/data";
import type { RaceRow } from "@wydolni/data/races";
import { repos as planRepos } from "@/components/plan/data";

/** Historia do trendu wagi i adaptacyjnego TDEE: 28 dni okna + 7 dni zapasu, 26 tygodni dla ekranu Trendy. */
export const HISTORY_DAYS = GOAL_HISTORY_DAYS;

let cached: ReturnType<typeof create> | null = null;

function create() {
  const store = getStore();
  return {
    goals: createGoalsRepo(store),
    habits: createHabitsRepo(store),
    trends: createTrendsReader(store),
    wellness: createWellnessRepo(store),
  };
}

/** Repozytoria modułu (tylko w komponentach klienckich, po zamontowaniu). */
export function goalRepos() {
  if (!cached) cached = create();
  return cached;
}

export interface WeightGoalView {
  row: GoalRow;
  direction: WeightDirection;
  plan: WeightGoalPlan;
}

/**
 * Plan celu wagowego z zapisanego wiersza (null, gdy wiersz uszkodzony). `week` — dane tygodnia z Żywienia:
 * z nimi termin „przy celu kalorii” liczy się z deficytu, który realnie wychodzi z celów dnia.
 */
export function weightGoalView(row: GoalRow | null, data: TrendData, today: string, week: GoalWeek | null): WeightGoalView | null {
  const direction = row ? directionOf(row) : null;
  if (!row || !direction) return null;
  const plan = weightGoalPlanForWeek(
    {
      goal: { direction, startKg: row.start_value ?? row.target_value, targetKg: row.target_value, ratePctPerWeek: row.rate_pct_per_week },
      days: data.days,
      body: data.body,
      today,
    },
    week,
  );
  return { row, direction, plan };
}

export interface GoalsData {
  data: TrendData;
  /** bieżący tydzień tak, jak liczy go Żywienie — do realnego terminu celu wagowego */
  week: GoalWeek;
  active: GoalRow[];
  habits: HabitStatus[];
  /** km z dziennika w bieżącym tygodniu */
  weekKm: number;
  /** nadchodzące starty, najbliższy pierwszy */
  races: RaceRow[];
}

/** The consents for reads of meals and health data. A failed answer counts as no consent. */
export function readGrantedConsents(): Promise<GrantedConsents> {
  return createConsentsRepo(getStore()).states().then(grantedFrom, () => ({}));
}

/** The consents are asked together with the reads that need none; only meals, wellness and the food week wait for the answer. */
export async function loadGoals(today: string, consents: Promise<GrantedConsents> = readGrantedConsents()): Promise<GoalsData> {
  const r = goalRepos();
  const monday = startOfWeek(today);
  const p = planRepos();
  const [data, week, active, habits, executed, races] = await Promise.all([
    r.trends.load(addDays(today, -HISTORY_DAYS), today, today, consents),
    loadGoalWeek(getStore(), today, {}, consents.then((g) => g.health_data === true && g.nutrition_data === true)),
    r.goals.active(),
    r.habits.statusFor(today, addDays(today, -365), consents.then((g) => g.health_data === true)),
    p.plan.executed(monday, addDays(monday, 6)),
    p.races.upcoming(today),
  ]);
  return {
    data,
    week,
    active,
    habits,
    weekKm: executed.reduce((sum, e) => sum + e.distanceKm, 0),
    races,
  };
}
