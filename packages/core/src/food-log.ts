// Szybkie logowanie jedzenia: ranking „często i ostatnio”, kopiowanie dnia lub posiłku, szablony posiłków.
// Czyste funkcje na strukturalnym typie wpisu — pasują do wiersza `meals` bez importu warstwy danych.
// Bez zapisu i bez nowych tabel: wywołujący sam zapisuje wynik.

import { addDays, isIsoDate } from "./calendar";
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
  /** kiedy zjedzono (UTC ISO), gdy plik podał godzinę (import CSV, #2204); brak = bez godziny */
  eatenAt?: string | null;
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

/** Minimum number of the user's own log entries before a food may be suggested as "fits the rest of today". */
export const FITS_MIN_ENTRIES = 3;
/** Remaining kcal below which no suggestion is made (the remainder is not meaningful). */
export const FITS_MIN_REMAINING_KCAL = 100;

export interface FitsRemainingOptions {
  /** day `YYYY-MM-DD`, local */
  today: string;
  hour?: number;
  mealType?: string;
  /** default 3 */
  limit?: number;
}

export interface FitsRemainingItem {
  key: string;
  foodId: string | null;
  name: string;
  count: number;
  /** usual portion (median grams from the user's own entries), null if never logged with a weight */
  grams: number | null;
  /** median kcal / protein of the user's own entries of this food (one usual portion) */
  kcal: number;
  proteinG: number | null;
}

/**
 * Usual foods whose usual portion fits what is left of today: only the user's own foods (>= FITS_MIN_ENTRIES entries),
 * never a portion above the remaining kcal. Foods that bring protein while protein is still missing come first,
 * otherwise the order of `rankFoods` (frequency × recency) is kept. Empty when the remainder is not meaningful.
 */
export function fitsRemaining(
  entries: readonly FoodLogEntry[],
  remaining: { kcal: number; proteinG?: number | null },
  options: FitsRemainingOptions,
): FitsRemainingItem[] {
  if (!Number.isFinite(remaining.kcal) || remaining.kcal < FITS_MIN_REMAINING_KCAL) return [];
  const byKey = new Map<string, FoodLogEntry[]>();
  for (const e of entries) {
    if (!e.name.trim() || !Number.isFinite(e.kcal) || e.kcal <= 0) continue;
    const k = foodKey(e);
    const list = byKey.get(k);
    if (list) list.push(e);
    else byKey.set(k, [e]);
  }
  const needProtein = remaining.proteinG !== undefined && remaining.proteinG !== null && remaining.proteinG > 5;
  const out: FitsRemainingItem[] = [];
  for (const r of rankFoods(entries, options)) {
    const own = byKey.get(r.key) ?? [];
    if (own.length < FITS_MIN_ENTRIES) continue;
    const kcal = median(own.map((e) => e.kcal));
    if (kcal === null || kcal <= 0 || kcal > remaining.kcal) continue;
    const prot = median(own.flatMap((e) => (e.proteinG !== null && e.proteinG !== undefined && e.proteinG >= 0 ? [e.proteinG] : [])));
    out.push({ key: r.key, foodId: r.foodId, name: r.name, count: own.length, grams: r.typicalGrams, kcal: Math.round(kcal), proteinG: prot });
  }
  if (needProtein) {
    const withProtein = (i: FitsRemainingItem) => (i.proteinG !== null && i.proteinG >= 5 ? 0 : 1);
    out.sort((a, b) => withProtein(a) - withProtein(b)); // stable: keeps ranking inside each group
  }
  return out.slice(0, Math.max(0, options.limit ?? 3));
}

/**
 * `fitsRemaining` narrowed to what a one-tap chip needs: the food is still in the user's own list and has a typical
 * portion in grams. Shared by web and phone so both show the same suggestions.
 */
export function fitsOwnFoods(
  entries: readonly FoodLogEntry[],
  remaining: { kcal: number; proteinG?: number | null },
  options: FitsRemainingOptions,
  ownFoodIds: ReadonlySet<string>,
): FitsRemainingItem[] {
  return fitsRemaining(entries, remaining, options).filter((i) => i.foodId !== null && ownFoodIds.has(i.foodId) && i.grams !== null);
}

/** A day before `day` that has logged meals, with what it holds (for the "copy from…" picker). */
export interface CopySourceDay {
  day: string;
  /** number of logged entries that day */
  count: number;
  /** meal types logged that day, in first-seen order */
  mealTypes: string[];
  /** total kcal logged that day (rounded), so the picker can show what a copy would bring */
  kcal: number;
}

/** How far back the "copy from…" picker looks. */
export const COPY_SOURCE_DAYS = 60;

/**
 * Days before `day` (at most `COPY_SOURCE_DAYS` back) that have meals, newest first. Days without
 * meals are left out, so the picker never offers an empty copy.
 */
export function copySourceDays(entries: readonly FoodLogEntry[], day: string, limit = 14): CopySourceDay[] {
  const from = addDays(day, -COPY_SOURCE_DAYS);
  const byDay = new Map<string, CopySourceDay>();
  for (const e of entries) {
    if (e.day >= day || e.day < from) continue;
    const found = byDay.get(e.day) ?? { day: e.day, count: 0, mealTypes: [], kcal: 0 };
    found.count += 1;
    found.kcal += cleanKcal(e.kcal);
    if (!found.mealTypes.includes(e.mealType)) found.mealTypes.push(e.mealType);
    byDay.set(e.day, found);
  }
  return [...byDay.values()]
    .map((d) => ({ ...d, kcal: Math.round(d.kcal) }))
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))
    .slice(0, Math.max(0, limit));
}

function cleanKcal(kcal: number): number {
  return Number.isFinite(kcal) && kcal > 0 ? kcal : 0;
}

/**
 * What copying `mealTypes` of `fromDay` would add: number of entries and their kcal (rounded). `mealTypes` null means
 * the whole day; an empty list means nothing is copied.
 */
export function copyPreview(entries: readonly FoodLogEntry[], fromDay: string, mealTypes: readonly string[] | null = null): { count: number; kcal: number } {
  let count = 0;
  let kcal = 0;
  for (const e of entries) {
    if (e.day !== fromDay || (mealTypes !== null && !mealTypes.includes(e.mealType))) continue;
    count += 1;
    kcal += cleanKcal(e.kcal);
  }
  return { count, kcal: Math.round(kcal) };
}

/**
 * The day to preselect in "copy from…": the same weekday last week, else yesterday, else the newest day
 * with meals. Null when no earlier day has meals.
 */
export function defaultCopySource(sources: readonly CopySourceDay[], day: string): string | null {
  const days = new Set(sources.map((s) => s.day));
  for (const candidate of [addDays(day, -7), addDays(day, -1)]) if (days.has(candidate)) return candidate;
  return sources[0]?.day ?? null;
}

function entryKey(e: FoodLogEntry): string {
  return [e.mealType, e.foodId ?? e.name.trim().toLowerCase(), e.grams ?? "", e.kcal].join("|");
}

/**
 * How many of the entries that a copy would create already exist on `toDay` (same meal type, food,
 * grams and kcal). Counts duplicates one-to-one, so copying one meal twice reports it the second time.
 * `mealTypes` limits the copy to those meal types; empty means nothing is copied.
 */
export function copyOverlap(entries: readonly FoodLogEntry[], fromDay: string, toDay: string, mealTypes: readonly string[]): number {
  if (fromDay === toDay || mealTypes.length === 0) return 0;
  const present = new Map<string, number>();
  for (const e of entries) if (e.day === toDay) present.set(entryKey(e), (present.get(entryKey(e)) ?? 0) + 1);
  let overlap = 0;
  for (const e of entries) {
    if (e.day !== fromDay || !mealTypes.includes(e.mealType)) continue;
    const left = present.get(entryKey(e)) ?? 0;
    if (left > 0) {
      present.set(entryKey(e), left - 1);
      overlap += 1;
    }
  }
  return overlap;
}

/** Longest and shortest source range the multi-day copy accepts. */
export const MIN_COPY_RANGE_DAYS = 2;
export const MAX_COPY_RANGE_DAYS = 7;

/** One source day of a multi-day copy and what happens to it. */
export interface RangeCopyDay {
  fromDay: string;
  toDay: string;
  /** entries on the source day that would be copied */
  count: number;
  /** their kcal (rounded) */
  kcal: number;
  /** entries the target day already holds */
  existing: number;
  /** true when the day is left out because the target already has entries (mode "skip") */
  skipped: boolean;
}

export interface RangeCopyPlan {
  /** Source days that have meals, in date order; days without meals are not listed. */
  days: RangeCopyDay[];
  /** Entries that would be created (skipped days not counted). */
  entries: number;
  /** Days that would receive entries. */
  copiedDays: number;
  /** Days left out because the target already has entries. */
  skippedDays: number;
  /** Days that would receive entries on top of existing ones (mode "merge"). */
  mergedDays: number;
}

/**
 * Plan of copying `days` (2–7) consecutive days starting at `fromStart` onto the days starting at `toStart`; day i goes to
 * `toStart + i`, so meal types and weekdays shift together. Source days without meals are left out. A target day that
 * already holds entries is skipped (`onExisting: "skip"`) or topped up (`"merge"`). Computed from the snapshot, so
 * overlapping ranges copy the original entries. Invalid input (bad dates, length outside 2–7, same start) gives an empty plan.
 */
export function planRangeCopy(
  entries: readonly FoodLogEntry[],
  range: { fromStart: string; days: number; toStart: string; onExisting: "skip" | "merge" },
): RangeCopyPlan {
  const plan: RangeCopyPlan = { days: [], entries: 0, copiedDays: 0, skippedDays: 0, mergedDays: 0 };
  const { fromStart, days, toStart, onExisting } = range;
  if (!isIsoDate(fromStart) || !isIsoDate(toStart) || fromStart === toStart) return plan;
  if (!Number.isInteger(days) || days < MIN_COPY_RANGE_DAYS || days > MAX_COPY_RANGE_DAYS) return plan;
  for (let i = 0; i < days; i += 1) {
    const fromDay = addDays(fromStart, i);
    const toDay = addDays(toStart, i);
    const { count, kcal } = copyPreview(entries, fromDay);
    if (count === 0) continue;
    const existing = entries.reduce((n, e) => (e.day === toDay ? n + 1 : n), 0);
    const skipped = existing > 0 && onExisting === "skip";
    plan.days.push({ fromDay, toDay, count, kcal, existing, skipped });
    if (skipped) plan.skippedDays += 1;
    else {
      plan.entries += count;
      plan.copiedDays += 1;
      if (existing > 0) plan.mergedDays += 1;
    }
  }
  return plan;
}
