// Jakość posiłku i dnia: ocena 1–10 (heurystyka) oraz sód, cukry i błonnik dnia.
// Skala jak w instrukcji trenera (§ 9): 9–10 pełnowartościowe białko, warzywa, mało przetworzone; 7–8 dobre białko,
// ale np. pszenne pieczywo, ser, więcej soli; 5–6 przeciętne (mało białka albo sporo przetworzonych); 1–4 słodycze,
// fast food, dużo cukru lub tłuszczu, mało białka. Wyjątek: przed akcentem biały ryż / pieczywo / dżem nie obniżają
// oceny (mniej błonnika i szybkie węglowodany to celowy wybór).
// Brak danych (null) nie zmienia oceny — nie karzemy za to, czego nie wiemy.

import type { DayKind } from "./meals";
import { type SodiumStatus, sodiumStatus } from "./nutrition";
import { round1 } from "./round";

/** Progi heurystyki — w jednym miejscu, do korekty przez trenera. */
export const MEAL_SCORE = {
  /** poniżej tylu kcal nie oceniamy (np. sama kawa) */
  minKcal: 50,
  base: 5,
  proteinHighG: 20,
  proteinHighShare: 0.25,
  proteinOkG: 10,
  proteinOkShare: 0.15,
  proteinLowShare: 0.1,
  /** „mało białka” liczymy dopiero w większym posiłku (przekąska z owocu to nie błąd) */
  proteinLowFromKcal: 250,
  fiberHighG: 5,
  fiberOkG: 3,
  /** mało błonnika liczymy dopiero w większym posiłku */
  fiberLowG: 1.5,
  fiberLowFromKcal: 250,
  sugarHighShare: 0.25,
  sugarMediumShare: 0.15,
  /** przed akcentem cukier obniża ocenę dopiero powyżej tego udziału */
  sugarPreWorkoutShare: 0.4,
  fatHighShare: 0.45,
  sodiumHighMg: 1500,
  sodiumMediumMg: 800,
  /** NOVA 4 (ultraprzetworzone): udział kcal */
  processedHighShare: 0.5,
  processedMediumShare: 0.25,
  /** cukier produktu NOVA 1 jest „naturalny”, gdy idzie z błonnikiem (≥ 5% masy cukru) albo z białkiem (≥ 20% kcal) */
  intrinsicFiberPerSugar: 0.05,
  intrinsicProteinShare: 0.2,
  highGi: 70,
  highGiCarbsG: 30,
} as const;

/** Pozycja posiłku (produkt) — do przetworzenia i indeksu glikemicznego. */
export interface ScoreItem {
  kcal: number;
  /** grupa NOVA 1–4 (z Open Food Facts albo ręcznie) */
  novaGroup?: number | null;
  glycemicIndex?: number | null;
  carbsG?: number | null;
  /** do rozróżnienia cukru naturalnego (cały owoc, mleko) od wolnego (dodany, sok, słodycze) */
  sugarG?: number | null;
  fiberG?: number | null;
  proteinG?: number | null;
}

export interface MealScoreInput {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** null = nie wiemy (np. szybki wpis bez cukrów) */
  sugarG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
  items?: ScoreItem[];
  /** posiłek przed akcentem (patrz isBeforeQualityMeal) */
  beforeQuality?: boolean;
}

export type MealScoreReason =
  | "proteinHigh"
  | "proteinOk"
  | "proteinLow"
  | "fiberHigh"
  | "fiberOk"
  | "fiberLow"
  | "unprocessed"
  | "processed"
  | "sugarHigh"
  /** cukier głównie z owoców lub nabiału — nie obniża oceny (informacja) */
  | "sugarNatural"
  | "fatHigh"
  | "sodiumHigh"
  | "highGi"
  | "preWorkout";

export interface MealScore {
  /** 1–10, liczba całkowita */
  score: number;
  /** co podniosło (+) albo obniżyło (−) ocenę, w kolejności sprawdzania */
  reasons: { code: MealScoreReason; effect: number }[];
}

const share = (grams: number, kcalPerGram: number, kcal: number) => (kcal > 0 ? (grams * kcalPerGram) / kcal : 0);

/**
 * Cukier „naturalny” w pozycjach: produkty nieprzetworzone (NOVA 1), w których cukrowi towarzyszy błonnik
 * (cały owoc, także suszony) albo dużo białka (mleko, jogurt naturalny, kefir). Sok ma mało błonnika — jego cukier
 * zostaje wolny.
 */
export function intrinsicSugarG(items: readonly ScoreItem[]): number {
  const s = MEAL_SCORE;
  return items.reduce((sum, i) => {
    const sugar = Math.max(0, i.sugarG ?? 0);
    if (i.novaGroup !== 1 || sugar === 0) return sum;
    const withFiber = (i.fiberG ?? 0) >= sugar * s.intrinsicFiberPerSugar;
    const withProtein = i.kcal > 0 && share(Math.max(0, i.proteinG ?? 0), 4, i.kcal) >= s.intrinsicProteinShare;
    return withFiber || withProtein ? sum + sugar : sum;
  }, 0);
}

/** Ocena posiłku 1–10; null, gdy posiłek jest za mały, żeby go oceniać. */
export function mealScore(input: MealScoreInput): MealScore | null {
  const s = MEAL_SCORE;
  const kcal = Math.max(0, input.kcal);
  if (kcal < s.minKcal) return null;
  const reasons: MealScore["reasons"] = [];
  const add = (code: MealScoreReason, effect: number) => reasons.push({ code, effect });
  const pre = input.beforeQuality === true;

  const proteinShare = share(input.proteinG, 4, kcal);
  if (input.proteinG >= s.proteinHighG || proteinShare >= s.proteinHighShare) add("proteinHigh", 2);
  else if (input.proteinG >= s.proteinOkG || proteinShare >= s.proteinOkShare) add("proteinOk", 1);
  else if (proteinShare < s.proteinLowShare && kcal >= s.proteinLowFromKcal) add("proteinLow", -1);

  if (input.fiberG !== null) {
    if (input.fiberG >= s.fiberHighG) add("fiberHigh", 2);
    else if (input.fiberG >= s.fiberOkG) add("fiberOk", 1);
    else if (!pre && input.fiberG < s.fiberLowG && kcal >= s.fiberLowFromKcal) add("fiberLow", -1);
  }

  const items = input.items ?? [];
  const itemsKcal = items.reduce((sum, i) => sum + Math.max(0, i.kcal), 0);
  const novaKnown = items.filter((i) => i.novaGroup !== null && i.novaGroup !== undefined);
  if (novaKnown.length > 0 && itemsKcal > 0) {
    const ultraShare = novaKnown.filter((i) => i.novaGroup === 4).reduce((sum, i) => sum + Math.max(0, i.kcal), 0) / itemsKcal;
    const knownShare = novaKnown.reduce((sum, i) => sum + Math.max(0, i.kcal), 0) / itemsKcal;
    if (ultraShare >= s.processedHighShare) add("processed", -2);
    else if (ultraShare >= s.processedMediumShare) add("processed", -1);
    else if (knownShare >= 0.5 && novaKnown.every((i) => (i.novaGroup ?? 4) <= 2)) add("unprocessed", 1);
  }

  if (input.sugarG !== null) {
    // Ocenę obniża cukier wolny (dodany, z soków i słodyczy), nie ten z całych owoców i nabiału (definicja WHO).
    const natural = Math.min(input.sugarG, intrinsicSugarG(items));
    const sugarShare = share(input.sugarG - natural, 4, kcal);
    if (natural > 0 && share(input.sugarG, 4, kcal) > s.sugarMediumShare && sugarShare <= s.sugarMediumShare) add("sugarNatural", 0);
    // Etykiety podają cukry ogółem (także laktozę): przy dużym udziale białka (skyr, twaróg, kefir) najwyżej −1.
    const dairyLike = proteinShare >= s.proteinHighShare;
    if (pre) {
      if (sugarShare > s.sugarPreWorkoutShare) add("sugarHigh", -1);
    } else if (sugarShare > s.sugarHighShare) add("sugarHigh", dairyLike ? -1 : -2);
    else if (sugarShare > s.sugarMediumShare) add("sugarHigh", -1);
  }

  if (share(input.fatG, 9, kcal) > s.fatHighShare) add("fatHigh", -1);

  if (input.sodiumMg !== null) {
    if (input.sodiumMg > s.sodiumHighMg) add("sodiumHigh", -2);
    else if (input.sodiumMg > s.sodiumMediumMg) add("sodiumHigh", -1);
  }

  const giItems = items.filter((i) => typeof i.glycemicIndex === "number" && Math.max(0, i.carbsG ?? 0) > 0);
  const giCarbs = giItems.reduce((sum, i) => sum + Math.max(0, i.carbsG ?? 0), 0);
  if (!pre && giCarbs >= s.highGiCarbsG) {
    const gi = giItems.reduce((sum, i) => sum + (i.glycemicIndex ?? 0) * Math.max(0, i.carbsG ?? 0), 0) / giCarbs;
    if (gi >= s.highGi) add("highGi", -1);
  }

  if (pre) add("preWorkout", 0);
  const raw = s.base + reasons.reduce((sum, r) => sum + r.effect, 0);
  return { score: Math.min(10, Math.max(1, Math.round(raw))), reasons };
}

/**
 * Neutral notes for a meal ("rich in protein", "rich in fibre", "processed"), taken from the score reasons.
 * The 1–10 number is never shown to the user (a bare number reads as a judgement); the notes are facts about the meal.
 * Zero-effect reasons are kept only when they inform ("before a key session", "natural sugar").
 */
export function mealBalanceNotes(score: MealScore | null): MealScoreReason[] {
  if (!score) return [];
  const seen = new Set<MealScoreReason>();
  for (const r of score.reasons) {
    if (r.effect !== 0 || r.code === "preWorkout" || r.code === "sugarNatural") seen.add(r.code);
  }
  return [...seen];
}

/** Pory posiłku, które przed akcentem mogą być „szybkie” (mało błonnika, biały ryż, pieczywo, dżem). */
const PRE_WORKOUT_MEALS = new Set(["pre_workout", "during_workout"]);

/**
 * Czy posiłek jest „przed akcentem”: posiłek przed treningiem i w trakcie w dzień akcentu, długiego albo startu,
 * a w dzień startu także śniadanie (zwykle ostatni posiłek przed biegiem).
 */
export function isBeforeQualityMeal(mealType: string, dayKind: DayKind): boolean {
  if (dayKind !== "quality" && dayKind !== "long" && dayKind !== "race") return false;
  return PRE_WORKOUT_MEALS.has(mealType) || (dayKind === "race" && mealType === "breakfast");
}

/** Średnia ocena dnia ważona kcal posiłków (0,1); null, gdy żaden posiłek nie ma oceny. */
export function dayScore(meals: { kcal: number; score: number | null }[]): number | null {
  const scored = meals.filter((m): m is { kcal: number; score: number } => m.score !== null && m.kcal > 0);
  const kcal = scored.reduce((sum, m) => sum + m.kcal, 0);
  if (kcal <= 0) return null;
  return round1(scored.reduce((sum, m) => sum + m.score * m.kcal, 0) / kcal);
}

// --- jakość dnia: sód, cukry, błonnik ----------------------------------------------

export const DAY_QUALITY = {
  fiberTargetG: 30,
  /** cukry (wszystkie, nie tylko dodane) jako udział kcal dnia */
  sugarWarningShare: 0.15,
  sugarAlertShare: 0.25,
} as const;

export type SugarStatus = "ok" | "warning" | "alert";
export type FiberStatus = "ok" | "low";

/** Cukry dnia względem zjedzonych kcal (dane z etykiet podają cukry ogółem, także z owoców i nabiału). */
export function sugarStatus(sugarG: number, kcal: number): SugarStatus {
  const sugarShare = share(sugarG, 4, kcal);
  if (sugarShare > DAY_QUALITY.sugarAlertShare) return "alert";
  if (sugarShare > DAY_QUALITY.sugarWarningShare) return "warning";
  return "ok";
}

export function fiberStatus(fiberG: number): FiberStatus {
  return fiberG >= DAY_QUALITY.fiberTargetG ? "ok" : "low";
}

/** Wpis dnia z wartościami jakości (null = brak danych w tym wpisie). */
export interface QualityEntry {
  kcal: number;
  sugarG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
}

export interface QualityValue<S> {
  /** suma ze znanych wpisów */
  value: number;
  status: S;
  /** wpisy bez tej wartości (suma może być zaniżona) */
  missing: number;
  /** wpisy z tą wartością — 0 = brak danych (nie „w normie”) */
  known: number;
}

export interface DayQuality {
  sodiumMg: QualityValue<SodiumStatus>;
  sugarG: QualityValue<SugarStatus>;
  fiberG: QualityValue<FiberStatus>;
}

function sumKnown(entries: QualityEntry[], key: "sugarG" | "fiberG" | "sodiumMg") {
  let value = 0;
  let missing = 0;
  let known = 0;
  for (const e of entries) {
    const v = e[key];
    if (v === null) {
      if (e.kcal > 0) missing++;
    } else {
      value += Math.max(0, v);
      known++;
    }
  }
  return { value: round1(value), missing, known };
}

/** Sód (ostrzeżenie > 2300 mg, alarm > 4000 mg), cukry i błonnik (cel ≥ 30 g) z wpisów dnia. */
export function dayQuality(entries: QualityEntry[]): DayQuality {
  const kcal = entries.reduce((sum, e) => sum + Math.max(0, e.kcal), 0);
  const sodium = sumKnown(entries, "sodiumMg");
  const sugar = sumKnown(entries, "sugarG");
  const fiber = sumKnown(entries, "fiberG");
  return {
    sodiumMg: { ...sodium, value: Math.round(sodium.value), status: sodiumStatus(sodium.value) },
    sugarG: { ...sugar, status: sugarStatus(sugar.value, kcal) },
    fiberG: { ...fiber, status: fiberStatus(fiber.value) },
  };
}
