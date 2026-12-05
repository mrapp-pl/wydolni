// Szybkie logowanie jedzenia: ranking „często i ostatnio”, kopiowanie dnia lub posiłku, szablony posiłków.
// Czyste funkcje na strukturalnym typie wpisu — pasują do wiersza `meals` bez importu warstwy danych.
// Bez zapisu i bez nowych tabel: wywołujący sam zapisuje wynik.

import { addDays } from "./calendar";
import { mealTypeForHour } from "./meals";
import { round1 } from "./round";

/** Minimalny wpis dziennika potrzebny do rankingu i kopiowania. */
export interface FoodLogEntry {
  /** dzień lokalny `YYYY-MM-DD` */
  day: string;
  mealType: string;
  /** produkt lub przepis; wpis bez identyfikatora liczymy po nazwie */
  foodId: string | null;
  name: string;
  grams: number | null;
  kcal: number;
  proteinG?: number | null;
  carbsG?: number | null;
  fatG?: number | null;
}

/** Wpis bez dnia i pory — pozycja szablonu. */
export type FoodLogItem = Omit<FoodLogEntry, "day" | "mealType">;

export interface RankedFood {
  key: string;
  foodId: string | null;
  name: string;
  count: number;
  lastDay: string;
  /** typowa (mediana) gramatura z historii; null gdy żaden wpis jej nie miał */
  typicalGrams: number | null;
  score: number;
}

export interface RankFoodsOptions {
  /** dzień „dziś” (`YYYY-MM-DD`) — liczony lokalnie, nie z `toISOString` */
  today: string;
  /** godzina lokalna 0–23 (Europe/Warsaw — `warsawHour`); gdy podana, wzmacnia produkty jadane o tej porze */
  hour?: number;
  /** albo wprost typ posiłku (ma pierwszeństwo przed `hour`) */
  mealType?: string;
  limit?: number;
}

/** Półokres zaniku „świeżości” w dniach: wpis sprzed 14 dni waży połowę wpisu z dziś. */
export const RANK_HALF_LIFE_DAYS = 14;
/** Mnożnik wagi wpisu z tej samej pory posiłku co żądana. */
export const RANK_MEAL_TYPE_BOOST = 1.5;

function dayNumber(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Math.floor(Date.UTC(y!, (m ?? 1) - 1, d ?? 1) / 86_400_000);
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : round1((sorted[mid - 1]! + sorted[mid]!) / 2);
}

function foodKey(e: Pick<FoodLogEntry, "foodId" | "name">): string {
  return e.foodId ? `id:${e.foodId}` : `name:${e.name.trim().toLocaleLowerCase("pl")}`;
}

/**
 * Ranking produktów: każdy wpis daje wagę `0.5^(wiek/półokres)` (częstość × świeżość), a wpis z pory posiłku
 * zgodnej z żądaną dostaje mnożnik `RANK_MEAL_TYPE_BOOST`. Wpisy z przyszłości liczymy jak dzisiejsze.
 * Remis: nowszy ostatni dzień, potem więcej wpisów, potem nazwa (stabilnie).
 */
export function rankFoods(entries: readonly FoodLogEntry[], options: RankFoodsOptions): RankedFood[] {
  const wanted = options.mealType ?? (options.hour === undefined ? null : mealTypeForHour(options.hour));
  const today = dayNumber(options.today);
  const groups = new Map<string, { entries: FoodLogEntry[]; score: number }>();
  for (const e of entries) {
    if (!e.name.trim()) continue;
    const age = Math.max(0, today - dayNumber(e.day));
    const weight = 0.5 ** (age / RANK_HALF_LIFE_DAYS) * (wanted !== null && e.mealType === wanted ? RANK_MEAL_TYPE_BOOST : 1);
    const key = foodKey(e);
    const g = groups.get(key) ?? { entries: [], score: 0 };
    g.entries.push(e);
    g.score += weight;
    groups.set(key, g);
  }
  const ranked: RankedFood[] = [...groups.entries()].map(([key, g]) => {
    const latest = g.entries.reduce((a, b) => (b.day > a.day ? b : a));
    return {
      key,
      foodId: latest.foodId,
      name: latest.name,
      count: g.entries.length,
      lastDay: latest.day,
      typicalGrams: median(g.entries.flatMap((e) => (e.grams !== null && e.grams > 0 ? [e.grams] : []))),
      score: Math.round(g.score * 1000) / 1000,
    };
  });
  ranked.sort(
    (a, b) =>
      b.score - a.score ||
      (a.lastDay < b.lastDay ? 1 : a.lastDay > b.lastDay ? -1 : 0) ||
      b.count - a.count ||
      a.name.localeCompare(b.name, "pl"),
  );
  return options.limit === undefined ? ranked : ranked.slice(0, Math.max(0, options.limit));
}

/** Kopia wpisów na inny dzień (opcjonalnie inna pora). Wartości zostają, kopia nie dzieli obiektów z oryginałem. */
function retarget(entries: readonly FoodLogEntry[], toDay: string, toMealType?: string): FoodLogEntry[] {
  return entries.map((e) => ({ ...e, day: toDay, mealType: toMealType ?? e.mealType }));
}

/** Cały dzień `fromDay` skopiowany na `toDay` (pusty dzień → pusta lista). */
export function copyDay(entries: readonly FoodLogEntry[], fromDay: string, toDay: string): FoodLogEntry[] {
  return retarget(
    entries.filter((e) => e.day === fromDay),
    toDay,
  );
}

/** Jedna pora posiłku z `fromDay` skopiowana na `toDay`, opcjonalnie pod inną porą (`toMealType`). */
export function copyMeal(
  entries: readonly FoodLogEntry[],
  from: { day: string; mealType: string },
  to: { day: string; mealType?: string },
): FoodLogEntry[] {
  return retarget(
    entries.filter((e) => e.day === from.day && e.mealType === from.mealType),
    to.day,
    to.mealType,
  );
}

/** „Skopiuj wczoraj”: dzień poprzedzający `today`. */
export function copyYesterday(entries: readonly FoodLogEntry[], today: string): FoodLogEntry[] {
  return copyDay(entries, addDays(today, -1), today);
}

export interface MealTemplate {
  name: string;
  mealType: string | null;
  items: FoodLogItem[];
}

export const MEAL_TEMPLATE_MAX_ITEMS = 50;
export const MEAL_TEMPLATE_MAX_NAME = 80;

export type TemplateParse = { ok: true; template: MealTemplate } | { ok: false; error: string };

function finiteNumber(v: unknown, min: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= min ? v : null;
}

function optionalNumber(v: unknown): number | null | undefined {
  if (v === undefined || v === null) return null;
  return finiteNumber(v, 0) ?? undefined;
}

/** Walidacja szablonu z danych zewnętrznych (np. JSON z pamięci urządzenia). Nigdy nie rzuca. */
export function parseMealTemplate(raw: unknown): TemplateParse {
  if (typeof raw !== "object" || raw === null) return { ok: false, error: "not-an-object" };
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === "string" ? r.name.trim() : "";
  if (!name || name.length > MEAL_TEMPLATE_MAX_NAME) return { ok: false, error: "name" };
  const mealType = r.mealType === undefined || r.mealType === null ? null : typeof r.mealType === "string" ? r.mealType : undefined;
  if (mealType === undefined) return { ok: false, error: "mealType" };
  if (!Array.isArray(r.items) || r.items.length === 0 || r.items.length > MEAL_TEMPLATE_MAX_ITEMS) return { ok: false, error: "items" };
  const items: FoodLogItem[] = [];
  for (const it of r.items) {
    if (typeof it !== "object" || it === null) return { ok: false, error: "item" };
    const i = it as Record<string, unknown>;
    const itemName = typeof i.name === "string" ? i.name.trim() : "";
    const kcal = finiteNumber(i.kcal, 0);
    const grams = i.grams === undefined || i.grams === null ? null : finiteNumber(i.grams, 0);
    const protein = optionalNumber(i.proteinG);
    const carbs = optionalNumber(i.carbsG);
    const fat = optionalNumber(i.fatG);
    const foodId = i.foodId === undefined || i.foodId === null ? null : typeof i.foodId === "string" ? i.foodId : undefined;
    if (!itemName || kcal === null || foodId === undefined || protein === undefined || carbs === undefined || fat === undefined) {
      return { ok: false, error: "item" };
    }
    if (i.grams !== undefined && i.grams !== null && grams === null) return { ok: false, error: "item" };
    items.push({ foodId, name: itemName, grams, kcal, proteinG: protein, carbsG: carbs, fatG: fat });
  }
  return { ok: true, template: { name, mealType, items } };
}

/** Szablon z wpisów jednej pory posiłku (bez dnia i pory w pozycjach). */
export function templateFromEntries(name: string, mealType: string | null, entries: readonly FoodLogEntry[]): MealTemplate {
  return {
    name: name.trim(),
    mealType,
    items: entries.map(({ day: _day, mealType: _type, ...item }) => ({ ...item })),
  };
}

/** Wpisy do dodania z szablonu: na dany dzień, pod porą szablonu albo wskazaną (`mealType`; domyślnie `snack`). */
export function applyTemplate(template: MealTemplate, day: string, mealType?: string): FoodLogEntry[] {
  const type = mealType ?? template.mealType ?? "snack";
  return template.items.map((item) => ({ ...item, day, mealType: type }));
}
