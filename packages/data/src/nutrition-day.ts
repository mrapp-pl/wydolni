// Jeden dzień żywienia z danych kilku modułów: typ dnia (ręcznie > plan > bieg), km biegu (dziennik > ręcznie > plan),
// waga (ostatni wpis regeneracji > „Dane do wyliczeń”) i cel dnia z @wydolni/core. Wspólne dla web, mobile i eksportu,
// żeby wszędzie cel liczył się tak samo.

import { weekDates } from "@wydolni/core/calendar";
import { SEARCHABLE_FOODS } from "@wydolni/core/polish-dishes";
import { type DayQuality, type MealScore, dayQuality, dayScore, isBeforeQualityMeal, mealScore } from "@wydolni/core/meal-score";
import {
  type AmountUnit,
  type DayKind,
  type DayTargetResult,
  type Nutrients,
  ageFromBirthYear,
  amountToGrams,
  dayKindFromPlan,
  dayTarget,
  isDeficitExemptKind,
  mealTotals,
  scaleExtras,
  scaleFood,
  toMealValues,
} from "@wydolni/core/meals";
import { redistributedDeficit } from "@wydolni/core/nutrition";
import { type RecoverySession, dayKindFromRuns } from "@wydolni/core/recovery-meal";
import type { GenericFood } from "@wydolni/core/generic-foods";
import { type LineFood, type ParsedLineItem, genericLineFoods } from "@wydolni/core/meal-line";
import { genericNova, genericNovaByName } from "@wydolni/core/generic-foods-nova";
import type { OffFood } from "@wydolni/core/off";
import { latestWeight } from "@wydolni/core/wellness";
import { WATER, waterTarget, waterTrainingBonus } from "@wydolni/core/water";
import type { Tables } from "@wydolni/db";
import {
  type EffectiveNutritionSettings,
  type Food,
  type FoodInput,
  type Meal,
  type MealTemplateItem,
  MEAL_TYPES,
  type MealType,
  type NutritionDay,
  type NutritionSettings,
  type NutritionRepo,
  type NutritionWeek,
  type ProfileBody,
  rankFoods,
  settingsWithProfile,
} from "./nutrition";
import { planDayEntry } from "./plan";

export const RUN_SPORTS: ReadonlySet<string> = new Set(["run", "trail_run", "treadmill"]);

export interface NutritionDayInput {
  day: string;
  settings: NutritionSettings | null;
  profile: ProfileBody | null;
  nutritionDay: NutritionDay | null;
  /** null = brak modułu planu */
  planDays: Tables<"plan_days">[] | null;
  /** null = brak dziennika */
  activities: Tables<"activities">[] | null;
  /** wpisy regeneracji (waga, kroki) z okresu kończącego się na `day` */
  wellness: Tables<"wellness_days">[];
  /**
   * Zmiana energii z aktywnego celu wagowego (goalKcalChangeFor: ujemna = deficyt, dodatnia = nadwyżka).
   * null albo brak = cel nie rozstrzyga i obowiązuje ręczny deficyt z „Danych do wyliczeń”.
   */
  goalKcalChange?: number | null;
  /** pierwszy dzień obowiązywania celu wagowego; wcześniejsze dni tygodnia nie biorą udziału w przenoszeniu deficytu */
  goalFrom?: string | null;
  /**
   * Typy dni tygodnia (repo.weekFor). Gdy są i deficyt pochodzi z celu wagowego, deficyt z dni akcentu, długiego biegu
   * i startu przenosimy na dni wolne i spokojne tego tygodnia. null albo brak = każdy dzień liczony osobno.
   */
  week?: NutritionWeek | null;
  /**
   * Kroki dnia zamiast wpisu z regeneracji — tylko do prognozy w Celach (dzień bez wpisu albo jeszcze niepełny
   * liczymy ze średniej z ostatnich dni). Ekrany Żywienia tego nie podają.
   */
  steps?: number | null;
  /**
   * Minuty treningu siłowego dnia z modułu siłowego (`strengthDayMinutes`); brak albo 0 = moduł wyłączony albo
   * nic tego dnia — cel bez zmian.
   */
  strength?: { minutes: number; source: "logged" | "planned" | "none" } | null;
}

/** Przeniesienie deficytu w tygodniu (tylko przy celu wagowym „schudnąć” i tygodniu z dniami bez deficytu). */
export interface DeficitShift {
  /** średni deficyt z celu wagowego, kcal na dzień */
  averagePerDay: number;
  /** deficyt zakładany w dni wolne i spokojne tego tygodnia (najwyżej 600 kcal) */
  perOpenDay: number;
  /** liczba dni tygodnia bez deficytu (akcent, długi bieg, start) */
  exemptDays: number;
}

export interface ResolvedNutritionDay {
  kind: DayKind;
  kindSource: "manual" | "plan" | "journal" | "default";
  /** typ dnia z planu (null = plan nie rozstrzyga) */
  planKind: DayKind | null;
  planKm: number | null;
  /** km biegu z dziennika (null = brak biegów albo dziennika) */
  journalKm: number | null;
  runKm: number;
  runSource: "journal" | "manual" | "plan" | "none";
  weightKg: number | null;
  ageYears: number | null;
  settings: EffectiveNutritionSettings | null;
  target: DayTargetResult | null;
  /** skąd deficyt albo nadwyżka: aktywny cel wagowy czy ręczne ustawienie w „Danych do wyliczeń” */
  energySource: "goal" | "manual";
  /** null = deficyt dnia nie jest przenoszony (brak celu, brak danych tygodnia albo tydzień bez dni akcentu) */
  deficitShift: DeficitShift | null;
  /** cel wody w ml (0 = brak wagi) i ustawienie ml/kg */
  waterTargetMl: number;
  waterMlPerKg: number;
  /** part of `waterTargetMl` added for a long or hard training day (0 = plain target) */
  waterBonusMl: number;
  /** minuty siłowe doliczone do celu (0 = brak) i czy to tylko zaplanowana sesja */
  strengthMin: number;
  strengthPlanned: boolean;
}

type RunRow = Pick<Tables<"activities">, "duration_s" | "distance_m" | "rpe">;

/** Typ dnia z biegów w dzienniku (te same progi „długi/akcent” co w sprawdzeniu posiłku regeneracyjnego); null = brak biegów. */
export function journalDayKind(runs: readonly RunRow[]): DayKind | null {
  const sessions: RecoverySession[] = runs.map((a) => ({
    startMin: 0,
    durationMin: (a.duration_s ?? 0) / 60,
    distanceKm: a.distance_m === null ? null : a.distance_m / 1000,
    rpe: a.rpe,
  }));
  return dayKindFromRuns(sessions);
}

const runsOn = (activities: readonly Tables<"activities">[] | null | undefined, day: string) =>
  (activities ?? []).filter((a) => a.local_date === day && RUN_SPORTS.has(a.sport) && (a.distance_m ?? 0) > 0);

export function resolveNutritionDay(input: NutritionDayInput): ResolvedNutritionDay {
  const plan = input.planDays ?? [];
  const runs = runsOn(input.activities, input.day);
  const planM = plan.filter((p) => p.day === input.day && p.status !== "skipped").reduce((sum, p) => sum + (p.planned_distance_m ?? 0), 0);
  const planKm = planM > 0 ? planM / 1000 : null;
  const journalKm = runs.length > 0 ? runs.reduce((sum, a) => sum + (a.distance_m ?? 0), 0) / 1000 : null;
  const planKind = dayKindFromPlan(plan.filter((p) => p.day === input.day).map(planDayEntry));

  const manualKm = input.nutritionDay?.run_km ?? null;
  const runKm = journalKm ?? manualKm ?? planKm ?? 0;
  const runSource = journalKm !== null ? "journal" : manualKm !== null ? "manual" : planKm !== null ? "plan" : "none";

  const manualKind = input.nutritionDay?.kind ?? null;
  const journalKind = journalDayKind(runs);
  const kind: DayKind = manualKind ?? planKind ?? journalKind ?? (runKm > 0 ? "easy" : "rest");
  const kindSource = manualKind ? "manual" : planKind ? "plan" : journalKind ? "journal" : "default";

  const weightKg = latestWeight(input.wellness, input.day) ?? input.settings?.weight_kg ?? null;
  const settings = settingsWithProfile(input.settings, input.profile);
  const ageYears = settings ? ageFromBirthYear(settings.birth_year, input.day) : null;
  const steps = (typeof input.steps === "number" && Number.isFinite(input.steps) ? input.steps : null) ?? input.wellness.find((w) => w.day === input.day)?.steps ?? 0;

  // Aktywny cel wagowy ma pierwszeństwo przed ręcznym deficytem — jedna liczba w Celach, Żywieniu i na pulpicie.
  const goalChange = typeof input.goalKcalChange === "number" && Number.isFinite(input.goalKcalChange) ? input.goalKcalChange : null;
  const energySource = goalChange !== null ? "goal" : "manual";
  // Deficyt z celu to średnia całego tygodnia: dni akcentu, długiego biegu i startu są bez deficytu, więc ich część
  // przenosimy na dni wolne i spokojne (decyzja właściciela 2026-11-11). Ręczny deficyt z definicji dotyczy tylko
  // dni wolnych i spokojnych, więc go nie ruszamy.
  const goalDeficit = goalChange !== null ? Math.max(0, -goalChange) : 0;
  let deficitShift: DeficitShift | null = null;
  if (goalDeficit > 0 && input.week) {
    const week = input.week;
    const kindOf = (date: string): DayKind => {
      if (date === input.day) return kind;
      const manual = week.nutritionDays.find((d) => d.day === date)?.kind ?? null;
      const fromPlan = dayKindFromPlan((week.planDays ?? []).filter((p) => p.day === date).map(planDayEntry));
      if (manual ?? fromPlan) return (manual ?? fromPlan)!;
      // Bez planu: długi bieg albo akcent z dziennika też są dniami bez deficytu (tak samo jak dla dnia, który oglądamy).
      const fromJournal = journalDayKind(runsOn(week.activities, date));
      return fromJournal === "long" || fromJournal === "quality" ? fromJournal : "rest";
    };
    const exempt = weekDates(input.day)
      .filter((date) => !input.goalFrom || date >= input.goalFrom)
      .map((date) => isDeficitExemptKind(kindOf(date)));
    const perOpenDay = redistributedDeficit(goalDeficit, exempt);
    if (perOpenDay > goalDeficit + 0.5) {
      deficitShift = { averagePerDay: goalDeficit, perOpenDay, exemptDays: exempt.filter(Boolean).length };
    }
  }
  const strengthMin = Math.max(0, input.strength?.minutes ?? 0);
  const strengthPlanned = strengthMin > 0 && input.strength?.source === "planned";
  const target =
    settings && weightKg !== null && ageYears !== null
      ? dayTarget({
          body: { weightKg, heightCm: settings.height_cm, ageYears, sex: settings.sex },
          kind,
          steps,
          runKm,
          strengthMin,
          deficitPerDay: goalChange !== null ? (deficitShift?.perOpenDay ?? goalDeficit) : settings.deficit_per_day,
          surplusPerDay: goalChange !== null ? Math.max(0, goalChange) : 0,
        })
      : null;

  const waterMlPerKg = input.settings?.water_ml_per_kg ?? WATER.defaultMlPerKg;
  const baseWater = waterTarget(weightKg, waterMlPerKg);
  const waterBonusMl = baseWater > 0 ? waterTrainingBonus({ runKm, strengthMin, hard: kind === "long" || kind === "quality" || kind === "race" }) : 0;
  return {
    kind,
    kindSource,
    planKind,
    planKm,
    journalKm,
    runKm,
    runSource,
    weightKg,
    ageYears,
    settings,
    target,
    energySource,
    deficitShift,
    waterTargetMl: baseWater + waterBonusMl,
    waterMlPerKg,
    waterBonusMl,
    strengthMin,
    strengthPlanned,
  };
}

/** Ocena jednej pory dnia z wpisów (produkty dają przetworzenie i IG); null, gdy brak wpisów albo za mało kcal. */
export function scoreMeals(group: Meal[], foodById: Map<string, Food>, beforeQuality: boolean): MealScore | null {
  if (group.length === 0) return null;
  const totals = mealTotals(group);
  const sum = (key: "sugar_g" | "fiber_g" | "sodium_mg") => {
    const known = group.map((m) => m[key]).filter((v): v is number => v !== null);
    return known.length > 0 ? known.reduce((a, b) => a + b, 0) : null;
  };
  return mealScore({
    ...totals,
    sugarG: sum("sugar_g"),
    fiberG: sum("fiber_g"),
    sodiumMg: sum("sodium_mg"),
    beforeQuality,
    items: group.map((m) => {
      const food = m.food_id ? foodById.get(m.food_id) : undefined;
      // NOVA z produktu; dla produktów podstawowych zapisanych przed zapisywaniem NOVA — po nazwie z bazy USDA.
      const nova = food ? (food.nova_group ?? (food.off_code ? null : genericNovaByName(food.name))) : null;
      return {
        kcal: m.kcal ?? 0,
        novaGroup: nova,
        glycemicIndex: food?.glycemic_index ?? null,
        carbsG: m.carbs_g,
        sugarG: m.sugar_g,
        fiberG: m.fiber_g,
        proteinG: m.protein_g,
      };
    }),
  });
}

export interface MealGroup {
  type: MealType;
  meals: Meal[];
  totals: Nutrients;
  score: MealScore | null;
}

/** Posiłki dnia w porach (kolejność jak w bazie), z sumą i oceną; puste pory pominięte. */
export function mealGroups(meals: Meal[], foods: Food[], kind: DayKind): MealGroup[] {
  const byId = new Map(foods.map((f) => [f.id, f]));
  return MEAL_TYPES.flatMap((type) => {
    const group = meals.filter((m) => m.meal_type === type);
    if (group.length === 0) return [];
    return [{ type, meals: group, totals: mealTotals(group), score: scoreMeals(group, byId, isBeforeQualityMeal(type, kind)) }];
  });
}

/** Średnia ocena dnia (ważona kcal) i sód / cukry / błonnik z wpisów. */
export function dayQualityOf(meals: Meal[], groups: MealGroup[]): { score: number | null; quality: DayQuality } {
  return {
    score: dayScore(groups.map((g) => ({ kcal: g.totals.kcal, score: g.score?.score ?? null }))),
    quality: dayQuality(meals.map((m) => ({ kcal: m.kcal ?? 0, sugarG: m.sugar_g, fiberG: m.fiber_g, sodiumMg: m.sodium_mg }))),
  };
}

/** Wartości wpisu z produktu w wybranej ilości (g / porcje / sztuki); null, gdy produkt nie zna gramatury jednostki. */
export function foodEntry(food: Food, amount: number, unit: AmountUnit): Omit<MealTemplateItem, "name"> | null {
  const grams = amountToGrams(amount, unit, { servingG: food.serving_g, pieceG: food.piece_g });
  if (grams === null || !(grams > 0)) return null;
  const n = scaleFood({ kcal: food.kcal_per_100g, proteinG: food.protein_g_per_100g, carbsG: food.carbs_g_per_100g, fatG: food.fat_g_per_100g }, grams);
  const x = scaleExtras({ sugarG: food.sugar_g_per_100g, fiberG: food.fiber_g_per_100g, saltG: food.salt_g_per_100g }, grams);
  return {
    food_id: food.id,
    grams,
    servings: unit === "g" ? null : amount,
    amount_unit: unit,
    ...toMealValues(n),
    kcal: n.kcal,
    sugar_g: x.sugarG,
    fiber_g: x.fiberG,
    sodium_mg: x.sodiumMg,
  };
}

/** Produkt podstawowy (USDA) → własny produkt na 100 g; waga sztuki z USDA, gdy jest. */
export const MAX_GENERIC_RESULTS = 6;

/** Dishes (built from generic ingredients) carry the `danie-` code prefix. */
export const isDishFood = (g: Pick<GenericFood, "code">): boolean => g.code.startsWith("danie-");

/**
 * Generic foods and Polish dishes for a meal-log search (web and mobile share it). Items the user already has
 * as their own food (same name) are left out so they show once, as their own.
 */
export function searchGenericFoods(query: string, ownNames: ReadonlySet<string>, limit = MAX_GENERIC_RESULTS): GenericFood[] {
  return rankFoods(SEARCHABLE_FOODS, query, limit).filter((f) => !ownNames.has(f.name));
}

export function genericToFoodInput(g: GenericFood): FoodInput {
  return {
    name: g.name,
    nova_group: genericNova(g.code),
    kcal_per_100g: g.kcal,
    protein_g_per_100g: g.proteinG,
    carbs_g_per_100g: g.carbsG,
    sugar_g_per_100g: g.sugarG,
    fat_g_per_100g: g.fatG,
    fiber_g_per_100g: g.fiberG,
    salt_g_per_100g: g.saltG,
    piece_g: g.pieceG,
  };
}

/** Produkt z Open Food Facts → własny produkt na 100 g (z kodem OFF do atrybucji ODbL). */
export function offToFoodInput(f: OffFood): FoodInput {
  return {
    name: f.name,
    brand: f.brand,
    barcode: f.code,
    off_code: f.code,
    kcal_per_100g: f.kcal,
    protein_g_per_100g: f.proteinG,
    carbs_g_per_100g: f.carbsG,
    sugar_g_per_100g: f.sugarG,
    fat_g_per_100g: f.fatG,
    fiber_g_per_100g: f.fiberG,
    salt_g_per_100g: f.saltG,
    nova_group: f.novaGroup,
  };
}

/** The foods the one-line meal parser may match: the user's own foods first (they win ties), then generic foods and dishes. */
export function mealLineFoods(own: readonly Food[]): LineFood[] {
  const mine: LineFood[] = own.map((f) => ({ id: f.id, name: f.name, pieceG: f.piece_g, servingG: f.serving_g, own: true }));
  return [...mine, ...genericLineFoods()];
}

/** A parsed line item resolved to a loggable food with its kcal (a range for portion-based estimates); null if it cannot be logged yet. */
export interface ResolvedLineItem {
  own: Food | null;
  generic: GenericFood | null;
  grams: number;
  kcal: number;
  kcalRange: { low: number; high: number } | null;
}

export function resolveLineItem(item: ParsedLineItem, own: readonly Food[], gramsOverride?: number | null): ResolvedLineItem | null {
  if (!item.food) return null;
  const grams = gramsOverride ?? item.grams;
  if (grams === null || !(grams > 0)) return null;
  const ownFood = own.find((f) => f.id === item.food?.id) ?? null;
  const generic = ownFood ? null : (SEARCHABLE_FOODS.find((g) => g.code === item.food?.id) ?? null);
  const per100 = ownFood ? ownFood.kcal_per_100g : generic ? generic.kcal : null;
  if (per100 === null) return null;
  const kcal = scaleFood({ kcal: per100, proteinG: 0, carbsG: 0, fatG: 0 }, grams).kcal;
  // Portion-based estimates scale the kcal by the same relative spread as the grams; typed or edited weights stay exact.
  const kcalRange =
    gramsOverride == null && item.range && item.grams ? { low: Math.round((kcal * item.range.low) / item.grams), high: Math.round((kcal * item.range.high) / item.grams) } : null;
  return { own: ownFood, generic, grams, kcal, kcalRange };
}

/**
 * Saves the confirmed items of a one-line meal and returns the ids of the rows it added (so a caller can offer Undo).
 * Items are written one after another; if a write fails, the error is thrown with the rows saved so far attached as
 * `savedIds`, so the caller can remove them and a retry never doubles a meal.
 */
export async function logResolvedLineItems(
  repo: Pick<NutritionRepo, "findOrAddFood" | "addMeal">,
  day: string,
  mealType: MealType,
  items: readonly ResolvedLineItem[],
  eatenAt: string | null = null,
): Promise<string[]> {
  const ids: string[] = [];
  try {
    for (const resolved of items) {
      const food = resolved.own ?? (resolved.generic ? await repo.findOrAddFood(genericToFoodInput(resolved.generic)) : null);
      if (!food) continue;
      const entry = foodEntry(food, resolved.grams, "g");
      if (!entry) continue;
      const row = await repo.addMeal({ day, meal_type: mealType, eaten_at: eatenAt, name: food.name, ...entry });
      ids.push(row.id);
    }
  } catch (error) {
    throw Object.assign(error instanceof Error ? error : new Error("save failed"), { savedIds: ids });
  }
  return ids;
}
