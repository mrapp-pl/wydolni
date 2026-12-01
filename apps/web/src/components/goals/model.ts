"use client";

// Wczytanie danych celów, nawyków i trendów z magazynu lokalnego; wszystkie wyliczenia przez @wydolni/core.

import { addDays, startOfWeek } from "@wydolni/core/calendar";
import type { WeightGoalPlan } from "@wydolni/core/goal-plan";
import type { WeightDirection } from "@wydolni/core/goals";
import { GOAL_HISTORY_DAYS, type GoalWeek, loadGoalWeek, weightGoalPlanForWeek } from "@wydolni/data/goal-energy";
import { createGoalsRepo, directionOf, type GoalRow } from "@wydolni/data/goals";
import { createHabitsRepo, type HabitStatus } from "@wydolni/data/habits";
import { createTrendsReader, type TrendData } from "@wydolni/data/trends";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { getStore } from "@/lib/data";
import type { RaceRow } from "@wydolni/data/races";
import { loadAthlete, repos as planRepos } from "@/components/plan/data";
import { athleteBasis, predictionFor } from "@/components/plan/race-logic";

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
  /** nadchodzące starty z prognozą (s; null = brak wyniku bazowego w profilu) */
  races: { race: RaceRow; predictedS: number | null }[];
}

export async function loadGoals(today: string): Promise<GoalsData> {
  const r = goalRepos();
  const monday = startOfWeek(today);
  const p = planRepos();
  const [data, week, active, habits, executed, upcoming, history, athlete] = await Promise.all([
    r.trends.load(addDays(today, -HISTORY_DAYS), today, today),
    loadGoalWeek(getStore(), today),
    r.goals.active(),
    r.habits.statusFor(today, addDays(today, -365)),
    p.plan.executed(monday, addDays(monday, 6)),
    p.races.upcoming(today),
    p.races.calibrationHistory(),
    loadAthlete(today),
  ]);
  const basis = athleteBasis(athlete.zonesRow);
  return {
    data,
    week,
    active,
    habits,
    weekKm: executed.reduce((sum, e) => sum + e.distanceKm, 0),
    races: upcoming.map((race) => ({ race, predictedS: predictionFor(race, basis, history)?.targetS ?? null })),
  };
}
