"use client";

// Wczytanie dnia żywienia z magazynu lokalnego i wyliczenia przez @wydolni/core (bez liczenia w komponentach).

import { useEffect, useMemo, useRef, useState } from "react";
import type { DayQuality } from "@wydolni/core/meal-score";
import { addDays, localDay } from "@wydolni/core/local-day";
import type { PersonalPortion } from "@wydolni/core/personal-portions";
import { type DayExtrasTotals, type DayKind, type DayTargetResult, type Nutrients, type Per100g, dayExtrasTotals, mealTotals, parseRecipeIngredients, recipePerServing, recipeTotals } from "@wydolni/core/meals";
import { type ProteinDistribution, proteinDistribution } from "@wydolni/core/nutrition-week";
import { type WeightTrend, personalThresholds, recoveryForDay, weightTrend } from "@wydolni/core/wellness";
import type { RecoveryAssessment } from "@wydolni/core/recovery";
import {
  createNutritionRepo,
  type EffectiveNutritionSettings,
  type Food,
  type LastMeal,
  type Meal,
  type MealTemplate,
  type NutritionDay,
  type NutritionSettings,
  type NutritionWeek,
  type ProfileBody,
  type Recipe,
} from "@wydolni/data/nutrition";
import { activeGoalEnergy, goalChangeOn } from "@wydolni/data/goal-energy";
import { fuelHintForDay } from "@wydolni/data/fuel-hint";
import { recoveryMealForDay } from "@wydolni/data/recovery-meal-hint";
import { type TrainingMeals, trainingMealsForDay } from "@wydolni/data/training-meals";
import type { RecoveryMealNote } from "@wydolni/core/recovery-meal";
import type { FuelHint } from "@wydolni/core/fuel-check";
import { type DeficitShift, type MealGroup, dayQualityOf, mealGroups, resolveNutritionDay } from "@wydolni/data/nutrition-day";
import type { ActivityRow, PlanDayRow } from "@wydolni/data/plan";
import { createWellnessRepo, type WellnessDay } from "@wydolni/data/wellness";
import type { KeyValueStore } from "@wydolni/data";
import { getStore } from "@/lib/data";
import { strengthDayMinutes } from "@wydolni/data/strength-calendar";

export interface DayData {
  day: string;
  /** minuty siłowe dnia z modułu siłowego (null = moduł wyłączony) — do celu kcal */
  strength: { minutes: number; source: "logged" | "planned" | "none" } | null;
  meals: Meal[];
  foods: Food[];
  recipes: Recipe[];
  templates: MealTemplate[];
  favorites: Set<string>;
  /** ostatnio jedzone własne produkty (najnowsze najpierw) */
  recent: Food[];
  /** ostatnio zapisane pory posiłków (14 dni przed dniem) — podpowiedź „jak ostatnio” */
  lastMeals: LastMeal[];
  /** usual portions per food, learned from the user's own logged meals */
  portions: PersonalPortion[];
  waterMl: number;
  /** stored water for the 7 days ending on `day` */
  waterRows: { day: string; ml: number }[];
  /** dates with a logged workout in the same 7 days */
  trainingDates: string[];
  /** wpis lokalny „Dane do wyliczeń” (rok i wzrost tylko jako zapas, gdy profil ich nie ma) */
  settings: NutritionSettings | null;
  /** rok urodzenia i wzrost z profilu (null = brak profilu) */
  profile: ProfileBody | null;
  nutritionDay: NutritionDay | null;
  /** null = brak modułu planu / dziennika */
  planDays: PlanDayRow[] | null;
  activities: ActivityRow[] | null;
  /** typ dnia z planu (null = brak planu albo brak wpisu na ten dzień) */
  planKind: DayKind | null;
  planKm: number | null;
  /** km biegu z dziennika (null = brak dziennika albo biegów tego dnia) */
  journalKm: number | null;
  wellness: WellnessDay[];
  /** zmiana energii z aktywnego celu wagowego (ujemna = deficyt); null = brak celu, dzień sprzed startu albo brak zgody zdrowotnej */
  goalKcalChange: number | null;
  /** pierwszy dzień obowiązywania celu wagowego (null = brak celu albo zgody zdrowotnej) */
  goalFrom: string | null;
  /** typy dni tygodnia (ręczne i z planu) — do przenoszenia deficytu z dni akcentu na dni wolne i spokojne */
  week: NutritionWeek | null;
}

/** Repozytoria żywienia na danym magazynie (panel: `getStore()`; trener: magazyn podopiecznego tylko do odczytu). */
export function nutritionReposFor(store: KeyValueStore) {
  return { store, nutrition: createNutritionRepo(store), wellness: createWellnessRepo(store) };
}

export function useRepos() {
  return useMemo(() => nutritionReposFor(getStore()), []);
}

export type Repos = ReturnType<typeof nutritionReposFor>;

/** The part of the day that needs no health consent (food log, plan, workouts), so it can be read before the consents are known. */
function loadDayLog(repos: Repos, day: string) {
  return Promise.all([
    repos.nutrition.mealsForDay(day),
    repos.nutrition.ownFoods(),
    repos.nutrition.ownRecipes(),
    repos.nutrition.ownTemplates(),
    repos.nutrition.favoriteFoodIds(),
    repos.nutrition.recentFoods(),
    repos.nutrition.lastMeals(day),
    repos.nutrition.usualPortions(),
    repos.nutrition.waterFor(day),
    repos.nutrition.getSettings(),
    repos.nutrition.profileBody(),
    repos.nutrition.getDay(day),
    repos.nutrition.planDaysFor(day),
    repos.nutrition.activitiesFor(day),
    repos.nutrition.weekFor(day),
    repos.nutrition.waterBetween(addDays(day, -6), day),
    repos.nutrition.activitiesBetween(addDays(day, -6), day),
  ]);
}

/** `health` — zgoda na Dane o zdrowiu; bez niej waga i regeneracja nie są czytane (cel z „Danych do wyliczeń”). */
export async function loadDayData(repos: Repos, day: string, health: boolean, strengthOn: boolean, log = loadDayLog(repos, day)): Promise<DayData> {
  const [[meals, foods, recipes, templates, favorites, recent, lastMeals, portions, waterMl, settings, profile, nutritionDay, planDays, activities, week, waterRows, stripActivities], wellness, goal] =
    await Promise.all([
      log,
      // 28 dni bazowej linii + 7 dni trendu
      health ? repos.wellness.range(addDays(day, -35), day) : Promise.resolve([]),
      // Cel wagowy to Dane o zdrowiu: bez zgody zdrowotnej cel dnia liczy się z ręcznego deficytu.
      health ? activeGoalEnergy(repos.store, localDay()) : Promise.resolve(null),
    ]);
  const goalKcalChange = goalChangeOn(goal, day);
  const goalFrom = goal?.from ?? null;
  const strength = strengthOn ? await strengthDayMinutes(repos.store, day, activities, true) : null;
  const resolved = resolveNutritionDay({ day, settings, profile, nutritionDay, planDays, activities, wellness, goalKcalChange, goalFrom, week, strength });
  return {
    day,
    strength,
    meals,
    foods,
    recipes,
    templates,
    favorites,
    recent,
    lastMeals,
    portions,
    waterMl,
    waterRows,
    trainingDates: (stripActivities ?? []).map((a) => a.local_date),
    settings,
    profile,
    nutritionDay,
    planDays,
    activities,
    planKind: resolved.planKind,
    planKm: resolved.planKm,
    journalKm: resolved.journalKm,
    wellness,
    goalKcalChange,
    goalFrom,
    week,
  };
}

/** Dane dnia + funkcja odświeżenia po zapisie. */
/** `health` — stan zgody zdrowotnej (null = jeszcze nieznany; zmiana wczytuje dzień od nowa). `strengthOn` — moduł siłowy włączony (dolicza siłownię do celu). */
export function useDayData(repos: Repos, day: string | null, health: boolean | null, strengthOn = false) {
  const [state, setState] = useState<{ data: DayData | null; version: number; failed: boolean }>({ data: null, version: 0, failed: false });
  const { version } = state;

  // Reads started while the consents were still loading; used once, by the load that follows for the same day.
  const early = useRef<{ repos: Repos; day: string; version: number; log: ReturnType<typeof loadDayLog> } | null>(null);

  useEffect(() => {
    if (!day) return;
    if (health === null) {
      const log = loadDayLog(repos, day);
      log.catch(() => undefined); // a failure is reported by the load that uses these reads
      early.current = { repos, day, version, log };
      return;
    }
    const ready = early.current;
    early.current = null;
    const log = ready && ready.repos === repos && ready.day === day && ready.version === version ? ready.log : undefined;
    let cancelled = false;
    void loadDayData(repos, day, health, strengthOn, log).then(
      (data) => {
        if (!cancelled) setState((s) => ({ ...s, data, failed: false }));
      },
      () => {
        // A failed load must not leave the screen on "loading" forever: show a retry instead.
        if (!cancelled) setState((s) => ({ ...s, failed: true }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [repos, day, version, health, strengthOn]);

  const reload = () => setState((s) => ({ ...s, version: s.version + 1, failed: false }));
  // Dane innego dnia niż wybrany traktujemy jak wczytywanie (bez mignięcia starych wartości).
  const data = state.data && state.data.day === day ? state.data : null;
  return { data, reload, error: state.failed && !data };
}

export interface DayModel {
  kind: DayKind;
  kindSource: "manual" | "plan" | "journal" | "default";
  runKm: number;
  runSource: "journal" | "manual" | "plan" | "none";
  /** minuty siłowe doliczone do celu (0 = brak) i czy to tylko zaplanowana sesja */
  strengthMin: number;
  strengthPlanned: boolean;
  weightKg: number | null;
  ageYears: number | null;
  /** ustawienia użyte do wyliczeń (rok i wzrost z profilu, jeśli są) */
  settings: EffectiveNutritionSettings | null;
  target: DayTargetResult | null;
  /** skąd deficyt albo nadwyżka: aktywny cel wagowy czy ręczne ustawienie */
  energySource: "goal" | "manual";
  /** deficyt z dni akcentu przeniesiony na dni wolne i spokojne (null = bez przenoszenia) */
  deficitShift: DeficitShift | null;
  eaten: Nutrients;
  /** sugar, fibre and sodium from the day's meals that carry them (values only) */
  extras: DayExtrasTotals;
  /** posiłki w porach dnia z sumą i oceną 1–10 */
  groups: MealGroup[];
  dayScore: number | null;
  quality: DayQuality;
  waterTargetMl: number;
  waterMlPerKg: number;
  trend: WeightTrend;
  recovery: RecoveryAssessment | null;
  baseline: { rhr?: number; hrv?: number };
  /** carbs vs the target before today's or tomorrow's key session (null = nothing to say) */
  fuelHint: FuelHint | null;
  /** protein per meal slot; `dominant` is set only for a finished day (today is never judged) */
  proteinSpread: ProteinDistribution | null;
  /** carbs and protein logged after a long or hard session today vs the recovery guideline (null = nothing to say) */
  recoveryNote: RecoveryMealNote | null;
  /** long and hard sessions between the day's meals, and the carbs eaten before the latest one */
  training: TrainingMeals;
}

/** Wszystkie wyliczenia dnia (cel, bilans, ocena, woda, trend wagi, regeneracja) — tylko przez @wydolni/core i data. */
export function computeDay(data: DayData): DayModel {
  const r = resolveNutritionDay(data);
  const groups = mealGroups(data.meals, data.foods, r.kind);
  const { score, quality } = dayQualityOf(data.meals, groups);
  const thresholds = personalThresholds(data.wellness, data.day);
  return {
    kind: r.kind,
    kindSource: r.kindSource,
    runKm: r.runKm,
    runSource: r.runSource,
    strengthMin: r.strengthMin,
    strengthPlanned: r.strengthPlanned,
    weightKg: r.weightKg,
    ageYears: r.ageYears,
    settings: r.settings,
    target: r.target,
    energySource: r.energySource,
    deficitShift: r.deficitShift,
    eaten: mealTotals(data.meals),
    extras: dayExtrasTotals(data.meals),
    groups,
    dayScore: score,
    quality,
    waterTargetMl: r.waterTargetMl,
    waterMlPerKg: r.waterMlPerKg,
    trend: weightTrend(data.wellness, data.day),
    recovery: recoveryForDay(data.wellness, data.day, thresholds),
    baseline: { rhr: thresholds.rhrBaseline, hrv: thresholds.hrvBaseline },
    fuelHint: fuelHintForDay(data, r, data.meals),
    proteinSpread: proteinDistribution(
      data.meals.map((m) => ({ slot: m.meal_type, proteinG: m.protein_g ?? 0 })),
      data.day < localDay(),
    ),
    recoveryNote: recoveryMealForDay(data, r, data.meals),
    training: trainingMealsForDay(data, data.meals),
  };
}

/** Produkt z bazy → wartości na 100 g dla @wydolni/core. */
export function per100(food: Food): Per100g {
  return { kcal: food.kcal_per_100g, proteinG: food.protein_g_per_100g, carbsG: food.carbs_g_per_100g, fatG: food.fat_g_per_100g };
}

/** Jedna porcja przepisu z aktualnych wartości produktów (usunięte produkty liczone jako brakujące). */
export function recipeServing(recipe: Recipe, foods: Food[]): { perServing: Nutrients; missing: number } {
  const byId = new Map(foods.map((f) => [f.id, f]));
  const ingredients = parseRecipeIngredients(recipe.ingredients).map((i) => {
    const food = byId.get(i.food_id);
    return { grams: i.grams, food: food ? per100(food) : null };
  });
  return { perServing: recipePerServing(ingredients, recipe.servings), missing: recipeTotals(ingredients).missing };
}

/** Nazwa produktu z marką. */
export const foodLabel = (f: Pick<Food, "name" | "brand">) => (f.brand ? `${f.name} (${f.brand})` : f.name);
