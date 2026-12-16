// Dziennik żywienia: przeliczanie produktu (wartości na 100 g) na gramaturę, przepisy na porcję,
// suma dnia z posiłków, typ dnia (ręcznie albo z planu) i cel dnia z nutrition.ts.
// Energia w kcal, masy w g; wartości zapisywane w posiłku zaokrąglamy do 0,1 (kolumny numeric(…, 1)).

import { getUnit } from "./catalog";
import {
  deficitFloorKcal,
  MAX_DAILY_DEFICIT,
  REST_DAY_MIN_CARBS_G,
  type BodyProfile,
  type EnergyBreakdown,
  type MacroTargets,
  type NutritionDayType,
  dailyEnergy,
  isDeficitExempt,
  macroTargets,
  weeklyTargets,
} from "./nutrition";
import { round1 } from "./round";

export interface Nutrients {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/** Wartości produktu na 100 g; brak makroskładnika = 0 w sumach. */
export interface Per100g {
  kcal: number;
  proteinG?: number | null;
  carbsG?: number | null;
  fatG?: number | null;
}

export const ZERO_NUTRIENTS: Nutrients = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };


const roundAll = (n: Nutrients): Nutrients => ({
  kcal: round1(n.kcal),
  proteinG: round1(n.proteinG),
  carbsG: round1(n.carbsG),
  fatG: round1(n.fatG),
});

const nonNegative = (value: number | null | undefined) => (value !== null && value !== undefined && value > 0 ? value : 0);

/** Produkt w gramaturze (np. 65 g płatków). */
export function scaleFood(food: Per100g, grams: number): Nutrients {
  const f = nonNegative(grams) / 100;
  return roundAll({
    kcal: nonNegative(food.kcal) * f,
    proteinG: nonNegative(food.proteinG) * f,
    carbsG: nonNegative(food.carbsG) * f,
    fatG: nonNegative(food.fatG) * f,
  });
}

export function scaleNutrients(n: Nutrients, factor: number): Nutrients {
  const f = nonNegative(factor);
  return roundAll({ kcal: n.kcal * f, proteinG: n.proteinG * f, carbsG: n.carbsG * f, fatG: n.fatG * f });
}

export function sumNutrients(items: Nutrients[]): Nutrients {
  return roundAll(
    items.reduce(
      (t, n) => ({ kcal: t.kcal + n.kcal, proteinG: t.proteinG + n.proteinG, carbsG: t.carbsG + n.carbsG, fatG: t.fatG + n.fatG }),
      ZERO_NUTRIENTS,
    ),
  );
}

// --- ilość: gramy, porcje, sztuki --------------------------------------------------

export type AmountUnit = "g" | "serving" | "piece";

/** Gramatura porcji i sztuki z produktu (null = produkt jej nie zna). */
export interface PortionSizes {
  servingG?: number | null;
  pieceG?: number | null;
}

/** Jednostki dostępne dla produktu: gramy zawsze, porcja i sztuka tylko gdy produkt zna ich gramaturę. */
export function amountUnits(sizes: PortionSizes): AmountUnit[] {
  const units: AmountUnit[] = ["g"];
  if (nonNegative(sizes.servingG) > 0) units.push("serving");
  if (nonNegative(sizes.pieceG) > 0) units.push("piece");
  return units;
}

/** Ilość w wybranej jednostce → gramy (0,1 g); null, gdy produkt nie zna gramatury tej jednostki. */
export function amountToGrams(amount: number, unit: AmountUnit, sizes: PortionSizes): number | null {
  const a = nonNegative(amount);
  if (unit === "g") return round1(a);
  const size = nonNegative(unit === "serving" ? sizes.servingG : sizes.pieceG);
  return size > 0 ? round1(a * size) : null;
}

// --- cukry, błonnik, sód ------------------------------------------------------------

/** 1 g soli = 400 mg sodu (sól = sód × 2,5). */
export const SODIUM_MG_PER_G_SALT = 400;

/** Wartości jakości na 100 g; null = brak na etykiecie. */
export interface Extras100g {
  sugarG?: number | null;
  fiberG?: number | null;
  saltG?: number | null;
}

/** Cukry, błonnik i sód w gramaturze; brak na etykiecie zostaje null (nie zero). */
export interface Extras {
  sugarG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
}

const known = (value: number | null | undefined): value is number => value !== null && value !== undefined && value >= 0;

export function scaleExtras(food: Extras100g, grams: number): Extras {
  const f = nonNegative(grams) / 100;
  return {
    sugarG: known(food.sugarG) ? round1(food.sugarG * f) : null,
    fiberG: known(food.fiberG) ? round1(food.fiberG * f) : null,
    sodiumMg: known(food.saltG) ? Math.round(food.saltG * SODIUM_MG_PER_G_SALT * f) : null,
  };
}

/** Suma jakości kilku pozycji: null tylko wtedy, gdy żadna pozycja nie zna wartości. */
export function sumExtras(items: Extras[]): Extras {
  const sum = (key: keyof Extras, digits: number) => {
    const values = items.map((i) => i[key]).filter(known);
    if (values.length === 0) return null;
    const f = 10 ** digits;
    return Math.round(values.reduce((a, b) => a + b, 0) * f) / f;
  };
  return { sugarG: sum("sugarG", 1), fiberG: sum("fiberG", 1), sodiumMg: sum("sodiumMg", 0) };
}

/** Posiłek z opcjonalnymi wartościami jakości (kolumny `sugar_g`, `fiber_g`, `sodium_mg`); null = brak danych. */
export interface MealExtrasRow {
  sugar_g?: number | null;
  fiber_g?: number | null;
  sodium_mg?: number | null;
}

/** Suma jednej wartości jakości z liczbą posiłków, które ją mają. */
export interface ExtraTotal {
  value: number | null;
  /** posiłki z tą wartością */
  covered: number;
}

export interface DayExtrasTotals {
  sugarG: ExtraTotal;
  fiberG: ExtraTotal;
  sodiumMg: ExtraTotal;
  /** wszystkie posiłki dnia */
  meals: number;
}

/**
 * Cukry, błonnik i sód z całego dnia. Posiłki bez danej wartości są pomijane (nie liczą się jako zero),
 * a `covered` / `meals` pokazuje, ile posiłków ją zna. Tylko opis — bez celów i ocen.
 */
export function dayExtrasTotals(meals: MealExtrasRow[]): DayExtrasTotals {
  const total = (key: keyof MealExtrasRow, digits: number): ExtraTotal => {
    const values = meals.map((m) => m[key]).filter(known);
    if (values.length === 0) return { value: null, covered: 0 };
    const f = 10 ** digits;
    return { value: Math.round(values.reduce((a, b) => a + b, 0) * f) / f, covered: values.length };
  };
  return { sugarG: total("sugar_g", 1), fiberG: total("fiber_g", 1), sodiumMg: total("sodium_mg", 0), meals: meals.length };
}

/** One display row of the fibre / sugar / sodium line. */
export interface ExtrasDisplayRow {
  key: "fiber" | "sugar" | "sodium";
  unit: "g" | "mg";
  /** total of the meals that have the value; null = no meal has it */
  value: number | null;
  covered: number;
  /** true when only part of the day's meals have the value (show a coverage note) */
  partial: boolean;
}

/** Rows for the day line (fibre, sugar, sodium). Empty when the day has no meals or no meal has any of the values. */
export function extrasDisplayRows(extras: DayExtrasTotals): ExtrasDisplayRow[] {
  if (extras.meals === 0) return [];
  const rows: ExtrasDisplayRow[] = [
    { key: "fiber", unit: "g", value: extras.fiberG.value, covered: extras.fiberG.covered, partial: false },
    { key: "sugar", unit: "g", value: extras.sugarG.value, covered: extras.sugarG.covered, partial: false },
    { key: "sodium", unit: "mg", value: extras.sodiumMg.value, covered: extras.sodiumMg.covered, partial: false },
  ];
  if (rows.every((r) => r.value === null)) return [];
  return rows.map((r) => ({ ...r, partial: r.value !== null && r.covered < extras.meals }));
}

/** Wiersz posiłku w kształcie tabeli `meals` (wartości to migawka z chwili wpisu). */
export interface MealValues {
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
}

/** Suma dnia z posiłków. */
export function mealTotals(meals: MealValues[]): Nutrients {
  return sumNutrients(
    meals.map((m) => ({ kcal: nonNegative(m.kcal), proteinG: nonNegative(m.protein_g), carbsG: nonNegative(m.carbs_g), fatG: nonNegative(m.fat_g) })),
  );
}

/** Nutrients → kolumny tabeli `meals`. */
export function toMealValues(n: Nutrients): MealValues {
  return { kcal: round1(n.kcal), protein_g: round1(n.proteinG), carbs_g: round1(n.carbsG), fat_g: round1(n.fatG) };
}

// --- przepisy ------------------------------------------------------------------

export interface RecipeIngredientInput {
  grams: number;
  /** null = produkt usunięty albo nieznany — pomijany w sumie i liczony w `missing` */
  food: Per100g | null;
}

export interface RecipeTotals extends Nutrients {
  grams: number;
  missing: number;
}

/** Cały przepis (wszystkie porcje). */
export function recipeTotals(ingredients: RecipeIngredientInput[]): RecipeTotals {
  const known = ingredients.filter((i) => i.food !== null);
  const total = sumNutrients(known.map((i) => scaleFood(i.food!, i.grams)));
  return {
    ...total,
    grams: round1(known.reduce((sum, i) => sum + nonNegative(i.grams), 0)),
    missing: ingredients.length - known.length,
  };
}

/** Jedna porcja przepisu. */
export function recipePerServing(ingredients: RecipeIngredientInput[], servings: number): Nutrients {
  if (!(servings > 0)) return ZERO_NUTRIENTS;
  return scaleNutrients(recipeTotals(ingredients), 1 / servings);
}

/** Pole `recipes.ingredients` (jsonb) → lista składników; śmieci są pomijane. */
export function parseRecipeIngredients(raw: unknown): { food_id: string; grams: number }[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const { food_id, grams } = item as { food_id?: unknown; grams?: unknown };
    return typeof food_id === "string" && typeof grams === "number" && grams > 0 ? [{ food_id, grams }] : [];
  });
}

// --- typ dnia --------------------------------------------------------------------

/** Wybór typu dnia w dzienniku żywienia (ręcznie albo z planu). */
export type DayKind = "rest" | "easy" | "quality" | "long" | "race";
export const DAY_KINDS: readonly DayKind[] = ["rest", "easy", "quality", "long", "race"];

/** Typ dnia → typ dnia w nutrition.ts. Start: bez deficytu (jak tydzień startu) i węglowodany jak w dniu akcentu. */
export function dayKindToNutrition(kind: DayKind): { dayType: NutritionDayType; raceWeek: boolean } {
  switch (kind) {
    case "rest":
      return { dayType: "rest", raceWeek: false };
    case "easy":
      return { dayType: "easy", raceWeek: false };
    case "quality":
      return { dayType: "quality", raceWeek: false };
    case "long":
      return { dayType: "long", raceWeek: false };
    case "race":
      return { dayType: "quality", raceWeek: true };
  }
}

/** Czy dzień tego typu jest bez deficytu (akcent, długi bieg, start) — te same zasady co weeklyTargets. */
export function isDeficitExemptKind(kind: DayKind): boolean {
  const { dayType, raceWeek } = dayKindToNutrition(kind);
  return isDeficitExempt(dayType, raceWeek);
}

/** Od tylu km planowany bieg bez jednostki z katalogu liczymy jako długi. */
export const LONG_RUN_FROM_KM = 16;

export interface PlanDayEntry {
  race_id?: string | null;
  /** kod jednostki z katalogu, np. "D1" (jeśli plan go zna) */
  unit_code?: string | null;
  title?: string | null;
  intensity?: string | null;
  planned_distance_m?: number | null;
  status?: string | null;
}

const KIND_RANK: Record<DayKind, number> = { rest: 0, easy: 1, quality: 2, long: 3, race: 4 };

function entryKind(entry: PlanDayEntry): DayKind {
  if (entry.race_id) return "race";
  const unit = (entry.unit_code && getUnit(entry.unit_code)) || (entry.title && getUnit(entry.title.trim().split(/\s/)[0] ?? ""));
  if (unit) {
    if (unit.long) return "long";
    if (unit.quality || unit.category === "K" || unit.category === "G") return "quality";
    return "easy";
  }
  const km = (entry.planned_distance_m ?? 0) / 1000;
  if (km >= LONG_RUN_FROM_KM) return "long";
  const intensity = (entry.intensity ?? "").trim().toUpperCase();
  if (/^(Q|I|T5K|T10K|THM|R)\b/.test(intensity)) return "quality";
  if (km > 0 || intensity !== "") return "easy";
  return "rest";
}

/**
 * Typ dnia z wpisów planu na ten dzień (pominięte nie liczą się). Kilka wpisów = najcięższy.
 * Brak wpisów → null (plan nie rozstrzyga — wtedy wybór ręczny).
 */
export function dayKindFromPlan(entries: PlanDayEntry[]): DayKind | null {
  const active = entries.filter((e) => e.status !== "skipped");
  if (active.length === 0) return entries.length > 0 ? "rest" : null;
  return active.map(entryKind).reduce((a, b) => (KIND_RANK[b] > KIND_RANK[a] ? b : a));
}

// --- cel dnia ---------------------------------------------------------------------

/**
 * Wiek z samego roku urodzenia, ostrożnie (zakładamy, że urodziny jeszcze nie minęły):
 * dzięki temu nikt poniżej 18 lat nie dostanie celu redukcyjnego.
 */
export function ageFromBirthYear(birthYear: number, day: string): number {
  const year = Number(day.slice(0, 4));
  return Math.max(0, year - birthYear - 1);
}

export interface DayTargetInput {
  body: BodyProfile;
  kind: DayKind;
  steps?: number;
  /** km biegu tego dnia (z dziennika, planu albo wpisany ręcznie) */
  runKm?: number;
  /** kcal biegu z zegarka (ma pierwszeństwo przed wyliczeniem) */
  runDeviceKcal?: number;
  /** zakładany deficyt dzienny (0 = utrzymanie) */
  deficitPerDay?: number;
  /** zakładana nadwyżka dzienna (cel „przytyć”); liczy się tylko, gdy nie ma deficytu */
  surplusPerDay?: number;
}

export interface DayTargetResult {
  energy: EnergyBreakdown;
  dayType: NutritionDayType;
  kcal: number;
  deficit: number;
  /** nadwyżka ponad zapotrzebowanie (0, gdy jej nie ma) */
  surplus: number;
  /** dzień bez deficytu (akcent, długi, start) */
  exempt: boolean;
  /** false poniżej 18 lat — cel = TDEE, bez redukcji */
  reductionAllowed: boolean;
  /** deficyt zmniejszony, bo inaczej zabrakłoby węglowodanów: minimum dnia treningowego albo próg dnia wolnego */
  carbsProtected: boolean;
  /** dzień wolny z deficytem: cel węglowodanów obniżony do tego, co mieści się w kcal (deficyt ma pierwszeństwo) */
  carbsReduced: boolean;
  /**
   * Dolny próg kcal (BMR albo 1200 / 1500 kcal — co wyższe), jeśli to on ograniczył deficyt tego dnia;
   * null, gdy deficyt jest pełny albo ograniczyło go coś innego (limit 600 kcal, węglowodany, dzień bez deficytu).
   */
  kcalFloor: number | null;
  macros: MacroTargets;
}

/**
 * Cel kcal i makro na dzień.
 * - Dni treningowe (easy, akcent, długi, start): węglowodany na trening mają pierwszeństwo przed deficytem —
 *   deficyt zmniejszamy, aż zmieści się minimum węglowodanów dnia.
 * - Dzień wolny: deficyt ma pierwszeństwo (decyzja właściciela 2026-11-11 — inaczej minimum 4 g/kg zdejmowało
 *   deficyt prawie w każdy dzień bez biegu i cel redukcji nie miał z czego powstać). Cel węglowodanów to wtedy
 *   tyle, ile mieści się w kcal po białku i tłuszczu, ale nigdy mniej niż REST_DAY_MIN_CARBS_G — jeśli tyle się
 *   nie mieści, deficyt jest zmniejszany. Dolne progi zostają: najwyżej 600 kcal i nigdy poniżej BMR.
 * - Nadwyżka (cel „przytyć”) dolicza się do zapotrzebowania w każdy dzień, także w dni akcentu.
 */
export function dayTarget(input: DayTargetInput): DayTargetResult {
  const { dayType, raceWeek } = dayKindToNutrition(input.kind);
  const runKm = nonNegative(input.runKm);
  const energy = dailyEnergy(input.body, {
    steps: nonNegative(input.steps),
    runs: runKm > 0 || nonNegative(input.runDeviceKcal) > 0 ? [{ distanceKm: runKm, deviceKcal: input.runDeviceKcal }] : [],
  });
  const floorKcal = deficitFloorKcal(energy.bmr, input.body.sex);
  const week = weeklyTargets([{ date: "d", tdee: energy.tdee, bmr: energy.bmr, floorKcal, dayType, raceWeek }], {
    deficitPerDay: nonNegative(input.deficitPerDay),
    ageYears: input.body.ageYears,
  });
  const day = week.days[0]!;
  let kcal = day.kcal;
  let macros = macroTargets({ kcal, weightKg: input.body.weightKg, heightCm: input.body.heightCm, dayType });
  let carbsProtected = false;
  let carbsReduced = false;
  if (macros.carbsShortfallG > 0 && day.deficit > 0) {
    if (dayType === "rest") {
      // Dzień wolny: deficyt zostaje, o ile mieści się próg REST_DAY_MIN_CARBS_G; cel węglowodanów zwija się
      // do tego, co mieści się w kcal. Gdy próg zdejmuje cały deficyt, dzień liczy się jak bez deficytu.
      const floorKcal = 4 * macros.proteinG + 9 * macros.fatG + 4 * REST_DAY_MIN_CARBS_G;
      const raised = Math.min(energy.tdee, Math.max(kcal, floorKcal));
      carbsProtected = raised > kcal + 1e-9;
      kcal = raised;
      macros = macroTargets({ kcal, weightKg: input.body.weightKg, heightCm: input.body.heightCm, dayType });
      if (energy.tdee - kcal > 1e-9 && macros.carbsShortfallG > 0) {
        carbsReduced = true;
        macros = { ...macros, carbsRangeG: { min: macros.carbsG, max: macros.carbsG }, carbsShortfallG: 0 };
      }
    } else {
      const raised = Math.min(energy.tdee, Math.max(kcal, macros.minKcalForCarbs));
      carbsProtected = raised > kcal;
      kcal = raised;
      macros = macroTargets({ kcal, weightKg: input.body.weightKg, heightCm: input.body.heightCm, dayType });
    }
  }
  // Czy to dolny próg kcal ograniczył deficyt (a nie limit 600 kcal ani węglowodany)?
  const wantedDeficit = week.reductionAllowed && !day.exempt ? Math.min(nonNegative(input.deficitPerDay), MAX_DAILY_DEFICIT) : 0;
  const kcalFloor = wantedDeficit > 0 && day.deficit < wantedDeficit - 0.5 && kcal <= Math.max(floorKcal, energy.tdee - day.deficit) + 0.5 && !carbsProtected ? floorKcal : null;
  const surplus = nonNegative(input.deficitPerDay) > 0 ? 0 : nonNegative(input.surplusPerDay);
  if (surplus > 0) {
    kcal = energy.tdee + surplus;
    macros = macroTargets({ kcal, weightKg: input.body.weightKg, heightCm: input.body.heightCm, dayType });
  }
  return {
    energy,
    dayType,
    kcal,
    deficit: Math.max(0, energy.tdee - kcal),
    surplus: Math.max(0, kcal - energy.tdee),
    exempt: day.exempt,
    reductionAllowed: week.reductionAllowed,
    carbsProtected,
    carbsReduced,
    kcalFloor,
    macros,
  };
}

/**
 * Cel węglowodanów do pokazania: zakres dnia („313–392”) albo jedna liczba, gdy zakres się zwinął
 * (dzień wolny z deficytem). `format` to formatowanie liczby danej platformy.
 */
export function carbsTargetLabel(range: { min: number; max: number }, format: (grams: number) => string): string {
  const min = format(range.min);
  const max = format(range.max);
  return min === max ? min : `${min}–${max}`;
}

export type BalanceStatus = "under" | "onTarget" | "over";

/** Bilans dnia: ile zostało do celu i czy jesteśmy w tolerancji (domyślnie ±5%). */
export function dayBalance(targetKcal: number, eatenKcal: number, tolerance = 0.05): { remaining: number; ratio: number; status: BalanceStatus } {
  const remaining = targetKcal - eatenKcal;
  const ratio = targetKcal > 0 ? eatenKcal / targetKcal : 0;
  const status: BalanceStatus = ratio > 1 + tolerance ? "over" : ratio < 1 - tolerance ? "under" : "onTarget";
  return { remaining, ratio, status };
}

/** Grupa posiłku wg godziny (0–23, Europe/Warsaw — użyj `warsawHour`): do 10 śniadanie, do 12 drugie śniadanie, do 16 obiad, do 21 kolacja, potem przekąska. */
export function mealTypeForHour(hour: number): "breakfast" | "second_breakfast" | "lunch" | "dinner" | "snack" {
  if (hour < 10) return "breakfast";
  if (hour < 12) return "second_breakfast";
  if (hour < 16) return "lunch";
  if (hour < 21) return "dinner";
  return "snack";
}

/**
 * Nutrient columns of a logged meal rescaled from `fromServings` to `toServings` (e.g. a recipe meal edited
 * from 1 to 2 servings). Works from the meal's own stored values, so it does not need the recipe or its foods.
 * Missing (null) values stay null; a non-positive `fromServings` or `toServings` returns the values unchanged.
 */
export function rescaleMealValues<T extends MealValues>(values: T, fromServings: number | null, toServings: number): T {
  if (fromServings === null || !(fromServings > 0) || !(toServings > 0)) return values;
  const f = toServings / fromServings;
  const scale = (v: number | null) => (v === null ? null : round1(v * f));
  return { ...values, kcal: scale(values.kcal), protein_g: scale(values.protein_g), carbs_g: scale(values.carbs_g), fat_g: scale(values.fat_g) };
}

/**
 * Grams per kilogram of body weight (#2236), one decimal ("1,6 g/kg"). The caller passes the same weight the day's
 * macro targets use. Null without a valid weight or amount.
 */
export function gramsPerKg(grams: number | null | undefined, weightKg: number | null | undefined): number | null {
  if (typeof grams !== "number" || !Number.isFinite(grams) || grams < 0) return null;
  if (typeof weightKg !== "number" || !Number.isFinite(weightKg) || weightKg <= 0) return null;
  return Math.round((grams / weightKg) * 10) / 10;
}
