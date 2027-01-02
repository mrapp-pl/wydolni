// Loads one month of the nutrition log and resolves a target per day (all numbers come from core / data).
// Shared by the web calendar and the phone Calendar tab.

import { addDays, localDay } from "@wydolni/core/local-day";
import { monthGrid, weekDates } from "@wydolni/core/calendar";
import { mealTotals } from "@wydolni/core/meals";
import { type CalendarRace, keyDayCarbsStatus, raceWeekCarbs, type NutritionCalendarMonth, type NutritionDayFacts, nutritionCalendarMonth } from "@wydolni/core/nutrition-calendar";
import { dayVsUsual } from "@wydolni/core/signal-baseline";
import { activeGoalEnergy, goalChangeOn } from "./goal-energy";
import { calendarTrainingFacts } from "./calendar-training";
import { strengthCalendarDays, strengthMinutesReader } from "./strength-calendar";
import { resolveNutritionDay } from "./nutrition-day";
import type { NutritionRepo } from "./nutrition";
import type { KeyValueStore } from "./store";
import { createRacesRepo } from "./races";
import type { WellnessRepo } from "./wellness";

/** The repos the loader reads; both apps build them from their own store. */
export interface MonthRepos {
  store: KeyValueStore;
  nutrition: NutritionRepo;
  wellness: WellnessRepo;
}

/** `food` = nutrition consent. Without it the month keeps trainings and races, and no meal, setting or target is read. */
export async function loadMonth(repos: MonthRepos, date: string, health: boolean, today: string | null, strengthOn = false, food = true): Promise<NutritionCalendarMonth> {
  const grid = monthGrid(date);
  const from = grid[0]![0]!;
  const to = grid[grid.length - 1]![6]!;
  const raceRows = await createRacesRepo(repos.store).list();
  const racesByDay = new Map<string, CalendarRace[]>();
  for (const r of raceRows) {
    if (r.race_date < from || r.race_date > to) continue;
    const list = racesByDay.get(r.race_date) ?? [];
    list.push({ name: r.name, distanceM: r.distance_m, status: r.status });
    racesByDay.set(r.race_date, list);
  }
  const [meals, nutritionDays, planDays, activities, settings, profile, wellness, goal, strengthDays, strengthMinutes] = await Promise.all([
    food ? repos.nutrition.mealsBetween(from, to) : Promise.resolve([]),
    food ? repos.nutrition.nutritionDaysBetween(from, to) : Promise.resolve([]),
    repos.nutrition.planDaysBetween(from, to),
    repos.nutrition.activitiesBetween(from, to),
    food ? repos.nutrition.getSettings() : Promise.resolve(null),
    food ? repos.nutrition.profileBody() : Promise.resolve(null),
    // 35 days of baseline before the grid for the latest weight; weight is health data, so only with consent
    health ? repos.wellness.range(addDays(from, -35), to) : Promise.resolve([]),
    health && food ? activeGoalEnergy(repos.store, localDay()) : Promise.resolve(null),
    strengthCalendarDays(repos.store, from, to).catch(() => []),
    strengthMinutesReader(repos.store, strengthOn),
  ]);

  const eaten = new Map<string, { kcal: number; count: number }>();
  for (const m of meals) {
    const cur = eaten.get(m.day) ?? { kcal: 0, count: 0 };
    cur.kcal += m.kcal ?? 0;
    cur.count += 1;
    eaten.set(m.day, cur);
  }
  const mealsByDay = new Map<string, typeof meals>();
  for (const m of meals) mealsByDay.set(m.day, [...(mealsByDay.get(m.day) ?? []), m]);

  const facts = new Map<string, NutritionDayFacts>();
  for (const week of grid) {
    for (const day of week) {
      const e = eaten.get(day);
      const { trained, trainingPlanned, sessions, plannedTitle, plannedDistanceM } = calendarTrainingFacts(day, activities, planDays, strengthDays);
      const resolved = resolveNutritionDay({
        strength: strengthMinutes(day, activities),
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
          activities, // hard runs without a plan move the deficit, as on the day card
        },
      });
      const wellnessDay = wellness.find((w) => w.day === day);
      const weight = wellnessDay?.weight_kg ?? null;
      const sleepLogged = (wellnessDay?.sleep_minutes ?? 0) > 0;
      // Same rule and target as the weekly fuel check; open days (today) are left out by the core month builder.
      const dayMeals = mealsByDay.get(day) ?? [];
      const keyDayCarbs = resolved.target && dayMeals.length > 0 ? keyDayCarbsStatus(day, resolved.kind, { kcal: e?.kcal ?? 0, carbsG: mealTotals(dayMeals).carbsG }, resolved.target.macros.carbsRangeG.min) : null;
      facts.set(day, { eatenKcal: e?.kcal ?? 0, mealCount: e?.count ?? 0, targetKcal: resolved.target?.kcal ?? null, trained, trainingPlanned, sessions, plannedTitle, plannedDistanceM, weightKg: weight, sleepLogged, races: racesByDay.get(day), keyDayCarbs, raceWeekCarbs: raceWeekCarbs(day, raceRows.map((r) => ({ date: r.race_date, name: r.name, distanceM: r.distance_m, status: r.status })), resolved.target?.macros.referenceWeightKg ?? null), usual: dayVsUsual(wellness, day) });
    }
  }
  return nutritionCalendarMonth(date, facts, today);
}
