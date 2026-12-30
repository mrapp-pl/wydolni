// Loads one week of nutrition data and runs it through the core summary (shared by web and mobile cards).
// All numbers come from @wydolni/core; this file only gathers the inputs.

import { addDays, weekDates } from "@wydolni/core/calendar";
import { type EatingWindow, eatingWindow } from "@wydolni/core/eating-window";
import { isOpenDay, localDay } from "@wydolni/core/local-day";
import { type FuelDayInput, type FuelRow, type StrengthFuelRow, fuelCheck, fuelRows, fuelTargetFromMacros, strengthFuelRows } from "@wydolni/core/fuel-check";
import { mealTotals } from "@wydolni/core/meals";
import { isLongOrHardSession } from "@wydolni/core/recovery-meal";
import { type CarbsPerKgByDayType, type LoggingCoverageLine, carbsPerKgByDayType, type NutritionWeekDay, type WeeklyNutritionSummary, dayTypeIntake, loggingCoverageLine, MEAL_GAP_RULES, type MealGap, type MealGapDay, mealGapObservation, summaryPending, proteinSpreadObservation, runRestIntake, type RunRestIntake, weekendPattern, weeklyNutritionSummary } from "@wydolni/core/nutrition-week";
import { type Observation, longRunDominance, nutritionWeekObservations, weeklyLoadTotals } from "@wydolni/core/week-observations";
import { type WaterWeekSummary, waterWeekSummary } from "@wydolni/core/water";
import { activeGoalEnergy, goalChangeOn } from "./goal-energy";
import type { NutritionRepo } from "./nutrition";
import { RUN_SPORTS, type NutritionDayInput, resolveNutritionDay } from "./nutrition-day";
import type { KeyValueStore } from "./store";
import { strengthMinutesReader } from "./strength-calendar";

/** Fibre and sodium of a day's meals: summed over meals that know them, null when none does (never zero). */
function microsOf(meals: readonly { fiber_g?: number | null; sodium_mg?: number | null }[]): { fiberG: number | null; sodiumMg: number | null } {
  const sum = (values: (number | null | undefined)[]) => {
    const known = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0);
    return known.length === 0 ? null : known.reduce((a, b) => a + b, 0);
  };
  return { fiberG: sum(meals.map((m) => m.fiber_g)), sodiumMg: sum(meals.map((m) => m.sodium_mg)) };
}

export interface WeekSummaryInput {
  /** any day of the week to summarise */
  day: string;
  settings: NutritionDayInput["settings"];
  profile: NutritionDayInput["profile"];
  planDays: NutritionDayInput["planDays"];
  wellness: NutritionDayInput["wellness"];
  week: NutritionDayInput["week"];
  goalFrom: string | null;
}

export interface WeekSummaryResult {
  /** Monday of the summarised week */
  week: string;
  value: WeeklyNutritionSummary | null;
  observations: Observation[];
  /** weekly water line; null when fewer than 4 days were logged */
  water: WaterWeekSummary | null;
  /** hard days with logged food, checked against the day target (empty = nothing to show) */
  fuel: FuelRow[];
  /** strength days without a hard run, protein only; always empty unless asked for (`options.strength`) */
  strengthFuel: StrengthFuelRow[];
  logged: number;
  total: number;
  /** how many more logged days of this week the summary needs; 0 once it is shown */
  missing: number;
  /** true when today completes the count and the summary appears once today closes (never "0 more days") */
  summaryTomorrow: boolean;
  /** neutral "N of the last 7 days" line; only for the week that contains today, null while nothing is logged */
  coverage7: LoggingCoverageLine | null;
  /** run days vs rest days over ~4 weeks (kcal, carbs, protein); null with thin data */
  runRest: RunRestIntake | null;
  /** average carbs in g/kg on hard days vs the other days of this week; null with thin data or without a weight */
  carbsByDayType: CarbsPerKgByDayType | null;
  /** average first and last meal time of the week's finished days; null with fewer than 4 days with two timed meals */
  eatingWindow: EatingWindow | null;
  /** which meal holds most of the gap to the target over the last finished days (`mealGapObservation`); null = nothing to say */
  mealGap: MealGap | null;
}

export async function loadWeekSummary(
  nutrition: NutritionRepo,
  store: KeyValueStore,
  data: WeekSummaryInput,
  health: boolean,
  /** `strength`: the viewer's own strength module is on. Off by default, so the coach hub never gets strength days. */
  options: { strength?: boolean } = {},
): Promise<WeekSummaryResult> {
  const dates = weekDates(data.day);
  const [from, to] = [dates[0] ?? data.day, dates[6] ?? data.day];
  // Weekend vs weekday needs ~4 weeks of meals: the 3 weeks before the shown one, then the shown week itself.
  const earlierDates = Array.from({ length: 21 }, (_, i) => addDays(from, i - 21));
  const [earlierMeals, mealsByDay, activities, prevActivities, rampActivities, goal, waterRows, strengthMinutes] = await Promise.all([
    Promise.all(earlierDates.map((d) => nutrition.mealsForDay(d))),
    Promise.all(dates.map((d) => nutrition.mealsForDay(d))),
    nutrition.activitiesBetween(from, to),
    nutrition.activitiesBetween(addDays(from, -7), addDays(from, -1)),
    nutrition.activitiesBetween(addDays(from, -28), addDays(from, -1)),
    health && data.goalFrom !== null ? activeGoalEnergy(store, localDay()) : Promise.resolve(null),
    nutrition.waterBetween(from, to),
    strengthMinutesReader(store, options.strength === true),
  ]);
  const today = localDay();
  // The last 7 days ending today can start in the previous week: read those meals separately (local reads only).
  const coverageDates = from <= today && today <= to ? Array.from({ length: 7 }, (_, i) => addDays(today, -i)) : [];
  const coverageLogged = new Set<string>();
  await Promise.all(
    coverageDates.map(async (d) => {
      const idx = dates.indexOf(d);
      const meals = idx >= 0 ? (mealsByDay[idx] ?? []) : await nutrition.mealsForDay(d);
      if (meals.length > 0) coverageLogged.add(d);
    }),
  );
  let weightKg: number | null = null;
  const fuelInputs: FuelDayInput[] = [];
  let waterTargetMl = 0;
  const waterDayTargets = new Map<string, number>();
  const longRunDates: string[] = [];
  const days: NutritionWeekDay[] = dates.map((date, i) => {
    const meals = mealsByDay[i] ?? [];
    const strength = strengthMinutes(date, activities);
    // Done strength sessions only: from the module, or logged in the journal (a watch import, with or without a duration).
    const strengthDone = options.strength === true && (strength.source === "logged" || (activities ?? []).some((a) => a.sport === "strength" && a.local_date === date));
    const resolved = resolveNutritionDay({
      day: date,
      settings: data.settings,
      profile: data.profile,
      nutritionDay: data.week?.nutritionDays.find((d) => d.day === date) ?? null,
      planDays: data.planDays === null ? null : (data.week?.planDays ?? data.planDays),
      activities,
      wellness: data.wellness,
      goalKcalChange: goalChangeOn(goal, date),
      goalFrom: goal?.from ?? null,
      week: data.week,
      strength, // same target as the day card (#2103)
    });
    if (resolved.waterTargetMl > 0) {
      waterTargetMl = resolved.waterTargetMl - resolved.waterBonusMl;
      waterDayTargets.set(date, resolved.waterTargetMl); // each day against its own target, training top-up included
    }
    if (resolved.kind === "long") longRunDates.push(date);
    if (meals.length > 0 && resolved.weightKg !== null) weightKg = resolved.weightKg;
    const eaten = mealTotals(meals);
    if (resolved.target) {
      fuelInputs.push({
        day: date,
        kind: resolved.kind,
        logged: meals.length > 0 && !isOpenDay(date, today) ? { kcal: eaten.kcal, carbsG: eaten.carbsG, proteinG: eaten.proteinG } : null,
        target: fuelTargetFromMacros(resolved.target.macros),
        strength: strengthDone,
      });
    }
    return {
      date,
      logged: meals.length > 0,
      open: isOpenDay(date, today),
      eatenKcal: eaten.kcal,
      eatenProteinG: eaten.proteinG,
      eatenCarbsG: eaten.carbsG,
      mealCount: meals.length,
      targetKcal: resolved.target?.kcal ?? null,
      targetProteinG: resolved.target?.macros.proteinG ?? null,
      hard: resolved.kind === "quality" || resolved.kind === "long" || resolved.kind === "race",
      carbsMinG: resolved.target?.macros.carbsRangeG.min ?? null,
      ...microsOf(meals),
    };
  });
  const value = weeklyNutritionSummary(days, weightKg);
  const runList = (activities ?? []).filter((a) => RUN_SPORTS.has(a.sport));
  const km = (list: typeof runList) => list.reduce((sum, a) => sum + (a.distance_m ?? 0) / 1000, 0);
  // The previous week is comparable only once this week is over.
  const weekOver = to < today;
  // Load ramp: 4 finished weeks only (the shown week counts once it is over); a partial week would look like a drop.
  const rampFirst = weekOver ? addDays(from, -21) : addDays(from, -28);
  const rampRows = weekOver ? [...(rampActivities ?? []), ...(activities ?? [])] : (rampActivities ?? []);
  const weeklyLoads = rampActivities
    ? weeklyLoadTotals(rampRows.map((a) => ({ date: a.local_date, durationS: a.duration_s ?? 0, rpe: a.rpe, sport: a.sport })), rampFirst, 4)
    : undefined;
  // Today's partial log is left out (not logged yet is not the same as a low day).
  const patternDays = [...earlierDates, ...dates].map((date, i) => {
    const meals = (i < 21 ? earlierMeals[i] : mealsByDay[i - 21]) ?? [];
    const totals = mealTotals(meals);
    return { date, logged: meals.length > 0 && date < today, eatenKcal: totals.kcal, eatenCarbsG: totals.carbsG, eatenProteinG: totals.proteinG };
  });
  // Hard day = a long or hard session (same rule as the recovery-meal check) that day; needs activities for the window.
  const hardDates = new Set(
    [...(rampActivities ?? []), ...(activities ?? [])]
      .filter((a) => isLongOrHardSession({ startMin: 0, durationMin: (a.duration_s ?? 0) / 60, distanceKm: a.distance_m === null ? null : a.distance_m / 1000, rpe: a.rpe }))
      .map((a) => a.local_date),
  );
  const dayTypes = rampActivities && activities ? dayTypeIntake(patternDays.map((d) => ({ ...d, hard: hardDates.has(d.date) }))) : null;
  const runDates = new Set([...(rampActivities ?? []), ...(activities ?? [])].filter((a) => RUN_SPORTS.has(a.sport)).map((a) => a.local_date));
  const runRest = rampActivities && activities ? runRestIntake(patternDays.map((d) => ({ ...d, run: runDates.has(d.date) }))) : null;
  const observations = value
    ? nutritionWeekObservations({
        summary: value,
        weeklyLoads,
        longRunDominance: longRunDominance(runList.map((a) => (a.distance_m ?? 0) / 1000), weekOver),
        proteinSpread: proteinSpreadObservation(mealsByDay.map((ms) => ms.map((m) => ({ slot: m.meal_type, proteinG: m.protein_g ?? 0 })))),
        weekendPattern: weekendPattern(patternDays),
        dayTypeIntake: dayTypes,
        runs: { km: km(runList), prevKm: weekOver && prevActivities ? km(prevActivities.filter((a) => RUN_SPORTS.has(a.sport))) : null, runDays: new Set(runList.map((a) => a.local_date)).size },
      })
    : [];
  const water = waterWeekSummary({ dates, water: waterRows, targetMl: waterTargetMl, dayTargets: waterDayTargets, longRunDates });
  const pending = summaryPending(days.filter((d) => d.logged).length, days.filter((d) => d.logged && d.open !== true).length);
  const mealGap = await loadMealGap(nutrition, data, goal, to < today ? to : addDays(today, -1));
  const fuelWeek = fuelCheck(fuelInputs);
  return { week: from, mealGap, value, observations, water, fuel: fuelRows(fuelWeek), strengthFuel: strengthFuelRows(fuelWeek), logged: days.filter((d) => d.logged).length, total: days.length, missing: value === null && pending.kind === "more" ? pending.n : 0, summaryTomorrow: pending.kind === "tomorrow", coverage7: coverageDates.length > 0 ? loggingCoverageLine(coverageLogged, today) : null, runRest, carbsByDayType: carbsPerKgByDayType(days, weightKg), eatingWindow: eatingWindow(dates.map((date, i) => ({ date, meals: mealsByDay[i] ?? [] })), today) };
}

/**
 * Days for `mealGapObservation`: the `MEAL_GAP_RULES.windowDays` finished days ending `last`, each with its own target
 * (same resolution as the day screen and the calendar). Local reads; never throws for the card.
 */
async function loadMealGap(
  nutrition: NutritionRepo,
  data: WeekSummaryInput,
  goal: Awaited<ReturnType<typeof activeGoalEnergy>>,
  last: string,
): Promise<MealGap | null> {
  try {
    const first = addDays(last, -(MEAL_GAP_RULES.windowDays - 1));
    const [meals, nutritionDays, planDays, activities] = await Promise.all([
      nutrition.mealsBetween(first, last),
      nutrition.nutritionDaysBetween(first, last),
      nutrition.planDaysBetween(first, last),
      nutrition.activitiesBetween(first, last),
    ]);
    const days: MealGapDay[] = Array.from({ length: MEAL_GAP_RULES.windowDays }, (_, i) => {
      const date = addDays(first, i);
      const dayMeals = meals.filter((m) => m.day === date);
      const kcalByType: Record<string, number> = {};
      for (const m of dayMeals) kcalByType[m.meal_type] = (kcalByType[m.meal_type] ?? 0) + (m.kcal ?? 0);
      const week = weekDates(date);
      const resolved = resolveNutritionDay({
        day: date,
        settings: data.settings,
        profile: data.profile,
        nutritionDay: nutritionDays.find((d) => d.day === date) ?? null,
        planDays,
        activities,
        wellness: data.wellness.filter((w) => w.day <= date),
        goalKcalChange: goalChangeOn(goal, date),
        goalFrom: goal?.from ?? null,
        week: { nutritionDays: nutritionDays.filter((d) => week.includes(d.day)), planDays: planDays ? planDays.filter((p) => week.includes(p.day)) : null },
      });
      return { date, targetKcal: resolved.target?.kcal ?? null, mealCount: dayMeals.length, kcalByType };
    });
    return mealGapObservation(days);
  } catch {
    return null;
  }
}
