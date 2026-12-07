"use client";

// Loads one month of the nutrition log and resolves a target per day (all numbers come from core / data).

import { useEffect, useState } from "react";
import { addDays, localDay } from "@wydolni/core/local-day";
import { monthGrid, weekDates } from "@wydolni/core/calendar";
import { type NutritionCalendarMonth, type NutritionDayFacts, nutritionCalendarMonth } from "@wydolni/core/nutrition-calendar";
import { activeGoalEnergy, goalChangeOn } from "@wydolni/data/goal-energy";
import { calendarTrainingFacts } from "@wydolni/data/calendar-training";
import { resolveNutritionDay } from "@wydolni/data/nutrition-day";
import type { Repos } from "./model";

async function loadMonth(repos: Repos, date: string, health: boolean, today: string | null): Promise<NutritionCalendarMonth> {
  const grid = monthGrid(date);
  const from = grid[0]![0]!;
  const to = grid[grid.length - 1]![6]!;
  const [meals, nutritionDays, planDays, activities, settings, profile, wellness, goal] = await Promise.all([
    repos.nutrition.mealsBetween(from, to),
    repos.nutrition.nutritionDaysBetween(from, to),
    repos.nutrition.planDaysBetween(from, to),
    repos.nutrition.activitiesBetween(from, to),
    repos.nutrition.getSettings(),
    repos.nutrition.profileBody(),
    // 35 days of baseline before the grid for the latest weight; weight is health data, so only with consent
    health ? repos.wellness.range(addDays(from, -35), to) : Promise.resolve([]),
    health ? activeGoalEnergy(repos.store, localDay()) : Promise.resolve(null),
  ]);

  const eaten = new Map<string, { kcal: number; count: number }>();
  for (const m of meals) {
    const cur = eaten.get(m.day) ?? { kcal: 0, count: 0 };
    cur.kcal += m.kcal ?? 0;
    cur.count += 1;
    eaten.set(m.day, cur);
  }

  const facts = new Map<string, NutritionDayFacts>();
  for (const week of grid) {
    for (const day of week) {
      const e = eaten.get(day);
      const { trained, trainingPlanned, plannedTitle, plannedDistanceM } = calendarTrainingFacts(day, activities, planDays);
      const resolved = resolveNutritionDay({
        day,
        settings,
        profile,
        nutritionDay: nutritionDays.find((d) => d.day === day) ?? null,
        planDays,
        activities,
        wellness: wellness.filter((w) => w.day <= day),
        goalKcalChange: goalChangeOn(goal, day),
        goalFrom: goal?.from ?? null,
        week: {
          nutritionDays: nutritionDays.filter((d) => weekDates(day).includes(d.day)),
          planDays: planDays ? planDays.filter((p) => weekDates(day).includes(p.day)) : null,
        },
      });
      const wellnessDay = wellness.find((w) => w.day === day);
      const weight = wellnessDay?.weight_kg ?? null;
      const sleepLogged = (wellnessDay?.sleep_minutes ?? 0) > 0;
      facts.set(day, { eatenKcal: e?.kcal ?? 0, mealCount: e?.count ?? 0, targetKcal: resolved.target?.kcal ?? null, trained, trainingPlanned, plannedTitle, plannedDistanceM, weightKg: weight, sleepLogged });
    }
  }
  return nutritionCalendarMonth(date, facts, today);
}

/** Month data + retry; `data` is null while loading, when the month changes or after a failed load (`error`). */
export function useMonthData(repos: Repos, month: string | null, health: boolean | null, today: string | null) {
  const [state, setState] = useState<{ month: string; data: NutritionCalendarMonth | null; failed: boolean } | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!month || health === null) return;
    let cancelled = false;
    void loadMonth(repos, month, health, today).then(
      (data) => {
        if (!cancelled) setState({ month, data, failed: false });
      },
      () => {
        if (!cancelled) setState({ month, data: null, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [repos, month, health, today, version]);
  const current = state && state.month === month ? state : null;
  const retry = () => {
    setState(null);
    setVersion((v) => v + 1);
  };
  return { data: current?.data ?? null, error: current?.failed ?? false, retry };
}
