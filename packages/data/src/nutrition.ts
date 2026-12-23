// Żywienie w trybie lokalnym: posiłki (`meals`), produkty na 100 g (`foods`), przepisy na porcję (`recipes`).
// Liczenie kcal i makro robi @wydolni/core (meals.ts) — repozytorium tylko zapisuje migawki wartości.
// Żywienie+ (F2-4): ulubione produkty (`food_favorites`), szablony posiłków (`meal_templates`) i woda (`water_days`).
// Dodatkowo dwie kolekcje tylko lokalne (bez tabeli w bazie — do decyzji przy podłączaniu Supabase):
// `nutrition_settings` (płeć, rok urodzenia, wzrost, deficyt, woda ml/kg) i `nutrition_days` (typ dnia, km biegu).

import { addDays, weekDates } from "@wydolni/core/calendar";
import { mealMinutesOnDay } from "@wydolni/core/eating-window";
import { copiedMealTime } from "@wydolni/core/meal-time";
import { normalizeBarcode } from "@wydolni/core/own-food";
import { COPY_SOURCE_DAYS, rankFoods as rankLoggedFoods, type FoodLogEntry } from "@wydolni/core/food-log";
import { FREQUENT_FOOD, foodUsageCounts } from "@wydolni/core/food-search-rank";
import type { AmountUnit } from "@wydolni/core/meals";
import type { MealTimeSample } from "@wydolni/core/meal-type-habits";
import { scaleTemplateItems, uniqueTemplateName } from "@wydolni/core/meal-template";
import { personalPortions, portionEventsFromMeals, type PersonalPortion } from "@wydolni/core/personal-portions";
import { addWater as addWaterMl } from "@wydolni/core/water";
import { Constants, type Enums, type Json, type Tables } from "@wydolni/db";
import { localCollection, type BaseRow, type CollectionOptions } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { nutritionSettingsCollection } from "./nutrition-settings";
import { optionalCollection } from "./optional";
import type { KeyValueStore } from "./store";

export type Meal = Tables<"meals">;
export type Food = Tables<"foods">;
export type Recipe = Tables<"recipes">;
export type MealType = Enums<"meal_type">;
export type FoodFavorite = Tables<"food_favorites">;
export type MealTemplate = Tables<"meal_templates">;
export type WaterDay = Tables<"water_days">;

/** Kolejność grup posiłków w dniu (Śniadanie … Po treningu) — jak enum w bazie. */
/** "Eat again" chips: look-back window, most chips shown, fewest foods before they appear. */
export const EAT_AGAIN_DAYS = 30;
export const EAT_AGAIN_MAX = 5;
export const EAT_AGAIN_MIN = 3;

export const MEAL_TYPES: readonly MealType[] = Constants.public.Enums.meal_type;

export type NutritionDayKind = "rest" | "easy" | "quality" | "long" | "race";

/** Dane do wyliczeń celu (tylko lokalnie; profil w bazie ma rok urodzenia i wzrost, nie ma płci). */
export interface NutritionSettings extends BaseRow {
  user_id: string;
  sex: "male" | "female";
  birth_year: number;
  height_cm: number;
  /** waga zapasowa, gdy brak wpisu w „Waga i regeneracja” */
  weight_kg: number | null;
  /** zakładany deficyt dzienny w kcal (0 = utrzymanie) */
  deficit_per_day: number;
  /**
   * cel wody w ml na kg masy ciała (brak = domyślnie 33 ml/kg z @wydolni/core/water); na koncie nie ma takiej kolumny,
   * więc wartość zostaje w urządzeniu (nutrition-settings.ts)
   */
  water_ml_per_kg?: number | null;
}

/** Ustawienia dnia (tylko lokalnie): ręczny typ dnia i km biegu, gdy nie ma ich w planie ani dzienniku. */
export interface NutritionDay extends BaseRow {
  user_id: string;
  day: string;
  kind: NutritionDayKind | null;
  run_km: number | null;
}

/** Dane o typach dni jednego tygodnia; listy mogą zawierać też inne dni — liczą się tylko dni tygodnia danego dnia. */
export interface NutritionWeek {
  /** ręczne wybory typu dnia */
  nutritionDays: NutritionDay[];
  /** wpisy planu; null = brak modułu planu */
  planDays: Tables<"plan_days">[] | null;
  /** biegi z dziennika tego tygodnia (typ dnia bez planu); null/brak = brak dziennika */
  activities?: Tables<"activities">[] | null;
}

export interface MealInput {
  day: string;
  meal_type: MealType;
  name: string;
  grams?: number | null;
  servings?: number | null;
  food_id?: string | null;
  recipe_id?: string | null;
  /** jak wpisano ilość (g / porcje / sztuki); przy porcjach i sztukach `servings` = ich liczba */
  amount_unit?: AmountUnit | null;
  kcal: number;
  protein_g?: number | null;
  carbs_g?: number | null;
  fat_g?: number | null;
  sugar_g?: number | null;
  fiber_g?: number | null;
  sodium_mg?: number | null;
  note?: string | null;
  /** czas zjedzenia (ISO UTC, z `mealTimeToIso`); null = bez godziny; brak pola przy edycji zostawia zapisaną godzinę (#2199) */
  eaten_at?: string | null;
}

export interface CopyMealsOptions {
  /** only this meal type; none = the whole day */
  fromType?: MealType | null;
  /** another meal type on the target day */
  toType?: MealType | null;
  /** eating time of the copies (ISO UTC); none = the source's clock time moved to the target day */
  eatenAt?: string | null;
}

/** Pozycja szablonu posiłku = posiłek bez dnia, pory i godziny (migawka wartości z chwili zapisu szablonu). */
export type MealTemplateItem = Omit<MealInput, "day" | "meal_type" | "eaten_at">;

export interface FoodInput {
  name: string;
  brand?: string | null;
  barcode?: string | null;
  /** kod produktu w Open Food Facts — przy takim produkcie UI pokazuje atrybucję ODbL */
  off_code?: string | null;
  kcal_per_100g: number;
  protein_g_per_100g?: number | null;
  carbs_g_per_100g?: number | null;
  sugar_g_per_100g?: number | null;
  fat_g_per_100g?: number | null;
  fiber_g_per_100g?: number | null;
  salt_g_per_100g?: number | null;
  serving_g?: number | null;
  piece_g?: number | null;
  glycemic_index?: number | null;
  nova_group?: number | null;
}

export interface RecipeIngredient {
  food_id: string;
  grams: number;
}

export interface RecipeInput {
  name: string;
  servings: number;
  ingredients: RecipeIngredient[];
  instructions?: string | null;
}

export type SettingsInput = Omit<NutritionSettings, keyof BaseRow | "user_id">;

/** Rok urodzenia i wzrost z profilu (`profiles`) — jedno źródło prawdy, gdy profil je ma. */
export interface ProfileBody {
  birth_year: number | null;
  height_cm: number | null;
}

/** Skąd pochodzi wartość w wyliczeniach: profil albo zapasowy wpis w „Dane do wyliczeń”. */
export type BodySource = "profile" | "local";

export type EffectiveNutritionSettings = NutritionSettings & {
  sources: { birth_year: BodySource; height_cm: BodySource };
};

/**
 * Ustawienia do wyliczeń z kolejnością źródeł: rok urodzenia i wzrost z profilu, jeśli profil je ma, inaczej
 * zapasowy wpis lokalny. Bez migracji — wpis lokalny zostaje nietknięty. Null, gdy brak ustawień żywienia
 * (płeć i cel są tylko tam).
 */
export function settingsWithProfile(
  settings: NutritionSettings | null,
  profile: ProfileBody | null,
): EffectiveNutritionSettings | null {
  if (!settings) return null;
  const birthYear = profile?.birth_year ?? null;
  const height = profile?.height_cm ?? null;
  return {
    ...settings,
    birth_year: birthYear ?? settings.birth_year,
    height_cm: height ?? settings.height_cm,
    sources: { birth_year: birthYear !== null ? "profile" : "local", height_cm: height !== null ? "profile" : "local" },
  };
}

const mine = <T extends { user_id: string }>(row: T) => row.user_id === LOCAL_USER_ID;

/** Tekst do porównań bez wielkości liter i polskich znaków („Jabłko” = „jablko”). */
export function searchKey(value: string): string {
  return value
    .toLocaleLowerCase("pl")
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

/** Własne produkty pasujące do zapytania (każde słowo w nazwie lub marce; kod kreskowy dokładnie). */
export function filterFoods<T extends Pick<Food, "name" | "brand" | "barcode">>(foods: T[], query: string): T[] {
  const words = searchKey(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return foods;
  return foods.filter((f) => {
    if (f.barcode && f.barcode === query.trim()) return true;
    const hay = searchKey(`${f.name} ${f.brand ?? ""}`);
    return words.every((w) => hay.includes(w));
  });
}

/**
 * Własne produkty najlepiej pasujące do nazwy rozpoznanej przez AI (luźniej niż `filterFoods`: nie każde słowo
 * zapytania musi wystąpić). Liczy się udział słów zapytania znalezionych w nazwie lub marce; produkt bez żadnego
 * trafienia odpada, a przy równym wyniku wygrywa krótsza nazwa (bliższa ogólnemu produktowi).
 */
export function rankFoods<T extends { name: string; brand?: string | null; aliases?: readonly string[] }>(foods: readonly T[], query: string, limit = 3): T[] {
  const words = searchKey(query)
    .split(/[^\p{L}\p{N}%]+/u)
    .filter((w) => w.length >= 2);
  if (words.length === 0) return [];
  // Rdzeń słowa (bez końcówki, ale co najmniej 4 litery): „jajka” trafia „jajko”, „gotowany” — „gotowana”,
  // a „baton” nie trafia „batat”.
  const stem = (w: string) => (w.length > 5 ? w.slice(0, -2) : w.length === 5 ? w.slice(0, -1) : w);
  const scored: { food: T; score: number; length: number }[] = [];
  for (const food of foods) {
    const hay = searchKey(`${food.name} ${food.brand ?? ""} ${(food.aliases ?? []).join(" ")}`);
    const hits = words.filter((w) => hay.includes(stem(w))).length;
    if (hits === 0) continue;
    // Pierwsze słowo zapytania to zwykle rodzaj produktu — bez niego dopasowanie jest słabe.
    const score = hits / words.length + (hay.includes(stem(words[0]!)) ? 0.5 : 0);
    scored.push({ food, score, length: food.name.length });
  }
  return scored
    .filter((s) => s.score >= 0.75)
    .sort((a, b) => b.score - a.score || a.length - b.length)
    .slice(0, limit)
    .map((s) => s.food);
}

function mealRow(input: MealInput): Omit<Meal, keyof BaseRow> {
  return {
    user_id: LOCAL_USER_ID,
    day: input.day,
    meal_type: input.meal_type,
    name: input.name.trim(),
    eaten_at: input.eaten_at ?? null,
    food_id: input.food_id ?? null,
    recipe_id: input.recipe_id ?? null,
    grams: input.grams ?? null,
    servings: input.servings ?? null,
    amount_unit: input.amount_unit ?? null,
    kcal: input.kcal,
    protein_g: input.protein_g ?? null,
    carbs_g: input.carbs_g ?? null,
    fat_g: input.fat_g ?? null,
    sugar_g: input.sugar_g ?? null,
    fiber_g: input.fiber_g ?? null,
    sodium_mg: input.sodium_mg ?? null,
    note: input.note ?? null,
  };
}

const UNITS: readonly string[] = ["g", "serving", "piece"];
const asUnit = (value: unknown): AmountUnit | null => (typeof value === "string" && UNITS.includes(value) ? (value as AmountUnit) : null);

/** Posiłek → pozycja szablonu albo kopia (bez dnia, pory i pól nadawanych przez warstwę danych). */
export function mealToItem(m: Meal): MealTemplateItem {
  return {
    name: m.name,
    food_id: m.food_id,
    recipe_id: m.recipe_id,
    grams: m.grams,
    servings: m.servings,
    amount_unit: asUnit(m.amount_unit),
    kcal: m.kcal ?? 0,
    protein_g: m.protein_g,
    carbs_g: m.carbs_g,
    fat_g: m.fat_g,
    sugar_g: m.sugar_g,
    fiber_g: m.fiber_g,
    sodium_mg: m.sodium_mg,
    note: m.note,
  };
}

/** Pora posiłku zjedzona ostatnio (przed danym dniem) — do jednego kliknięcia „jak ostatnio”. */
export interface LastMeal {
  type: MealType;
  fromDay: string;
  names: string[];
  kcal: number;
  count: number;
}

/**
 * Dla każdej pory: ostatni dzień przed `day` (w oknie `lookbackDays`), w którym ją zapisano, z nazwami i kcal.
 * Kolejność jak `MEAL_TYPES`; pory bez wpisu w oknie są pomijane.
 */
export function lastMealsByType(rows: readonly Pick<Meal, "day" | "meal_type" | "name" | "kcal">[], day: string, lookbackDays = 14): LastMeal[] {
  const from = addDays(day, -lookbackDays);
  const latest = new Map<MealType, string>();
  for (const r of rows) {
    if (r.day >= day || r.day < from) continue;
    const seen = latest.get(r.meal_type);
    if (!seen || r.day > seen) latest.set(r.meal_type, r.day);
  }
  return MEAL_TYPES.flatMap((type) => {
    const fromDay = latest.get(type);
    if (!fromDay) return [];
    const items = rows.filter((r) => r.meal_type === type && r.day === fromDay);
    return [{ type, fromDay, names: items.map((r) => r.name), kcal: Math.round(items.reduce((sum, r) => sum + (r.kcal ?? 0), 0)), count: items.length }];
  });
}

const numberOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const textOrNull = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v : null);

/** Pole `meal_templates.items` (jsonb) → pozycje; śmieci (bez nazwy albo kcal) są pomijane. */
export function parseTemplateItems(raw: unknown): MealTemplateItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item): MealTemplateItem[] => {
    if (typeof item !== "object" || item === null) return [];
    const r = item as Record<string, unknown>;
    const name = textOrNull(r.name);
    const kcal = numberOrNull(r.kcal);
    if (!name || kcal === null || kcal < 0) return [];
    return [
      {
        name,
        kcal,
        food_id: textOrNull(r.food_id),
        recipe_id: textOrNull(r.recipe_id),
        grams: numberOrNull(r.grams),
        servings: numberOrNull(r.servings),
        amount_unit: asUnit(r.amount_unit),
        protein_g: numberOrNull(r.protein_g),
        carbs_g: numberOrNull(r.carbs_g),
        fat_g: numberOrNull(r.fat_g),
        sugar_g: numberOrNull(r.sugar_g),
        fiber_g: numberOrNull(r.fiber_g),
        sodium_mg: numberOrNull(r.sodium_mg),
        note: textOrNull(r.note),
      },
    ];
  });
}

export function createNutritionRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const meals = localCollection<Meal>(store, "meals", options);
  const foods = localCollection<Food>(store, "foods", options);
  const recipes = localCollection<Recipe>(store, "recipes", options);
  const settings = nutritionSettingsCollection(store, options);
  const days = localCollection<NutritionDay>(store, "nutrition_days", options);
  const favorites = localCollection<FoodFavorite>(store, "food_favorites", options);
  const templates = localCollection<MealTemplate>(store, "meal_templates", options);
  const water = localCollection<WaterDay>(store, "water_days", options);
  let waterQueue: Promise<void> = Promise.resolve();

  return {
    meals,
    foods,
    recipes,
    settings,
    days,
    favorites,
    templates,
    water,

    mealsForDay(day: string) {
      return meals.list((m) => mine(m) && m.day === day);
    },

    /** The user's usual portions per food, learned from their own logged meals (no new data stored). */
    async usualPortions(): Promise<PersonalPortion[]> {
      return personalPortions(portionEventsFromMeals(await meals.list(mine)));
    },

    addMeal(input: MealInput) {
      return meals.insert(mealRow(input));
    },

    /** Edycja wpisu: nowe wartości (np. inna ilość albo pora) zastępują migawkę. */
    updateMeal(id: string, input: MealInput) {
      const { user_id: _owner, eaten_at, ...row } = mealRow(input);
      // No `eaten_at` in the input = keep the stored time (a plain edit of amount or type must not wipe it).
      return meals.update(id, input.eaten_at === undefined ? row : { ...row, eaten_at });
    },

    removeMeal(id: string) {
      return meals.remove(id);
    },

    /**
     * Kopiuje posiłki z innego dnia (np. z wczoraj): cały dzień albo jedną porę (`fromType`), opcjonalnie
     * do innej pory (`toType`). Wartości to te same migawki co w oryginale. Zwraca liczbę skopiowanych wpisów.
     * A copy keeps the source's Warsaw clock time on the target day (#2208), unless `eatenAt` sets one (#2239: "now").
     */
    async copyMeals(fromDay: string, toDay: string, options: CopyMealsOptions = {}) {
      return (await this.copyMealsTracked(fromDay, toDay, options)).length;
    },

    /** Jak `copyMeals`, ale zwraca identyfikatory nowych wpisów (żeby dało się cofnąć dokładnie tę kopię). */
    async copyMealsTracked(fromDay: string, toDay: string, options: CopyMealsOptions = {}) {
      const source = await meals.list((m) => mine(m) && m.day === fromDay && (!options.fromType || m.meal_type === options.fromType));
      const ids: string[] = [];
      for (const m of source) {
        const row = await meals.insert(mealRow({ ...mealToItem(m), day: toDay, meal_type: options.toType ?? m.meal_type, eaten_at: options.eatenAt ?? copiedMealTime(fromDay, toDay, m.eaten_at) }));
        ids.push(row.id);
      }
      return ids;
    },

    /**
     * The user's logged entries from 60 days before `day` up to 30 days after it, as plain log entries.
     * Feeds the "copy from…" picker (which days have meals) and the "already added" check; nothing is stored.
     */
    async copyLog(day: string): Promise<FoodLogEntry[]> {
      const from = addDays(day, -COPY_SOURCE_DAYS);
      const to = addDays(day, 30);
      const rows = await meals.list((r) => mine(r) && r.day >= from && r.day <= to);
      return rows.map((r) => ({ day: r.day, mealType: r.meal_type, foodId: r.food_id ?? r.recipe_id ?? null, name: r.name, grams: r.grams, kcal: r.kcal ?? 0, proteinG: r.protein_g ?? null }));
    },

    /** Usuwa wskazane wpisy (cofnięcie kopii); inne wpisy dnia zostają nietknięte. */
    async removeMeals(ids: readonly string[]) {
      for (const id of ids) await meals.remove(id);
    },

    /** Own meals of the 30 days up to `day` as (type, time) samples; feeds `learnedMealTypeForHour` (`at`) and `usualMealTime` (`minutes`: only a real `eaten_at`, never the save time). Nothing is stored. */
    async mealTimeSamples(day: string): Promise<MealTimeSample<Meal["meal_type"]>[]> {
      const from = addDays(day, -30);
      const rows = await meals.list((r) => mine(r) && r.day >= from && r.day <= day);
      return rows.map((r) => ({ meal_type: r.meal_type, at: r.eaten_at ?? r.created_at, minutes: mealMinutesOnDay(r.day, r.eaten_at) }));
    },

    /** Ostatnio zapisane pory posiłków (z 14 dni przed `day`) — podpowiedź „jak ostatnio”. */
    async lastMeals(day: string): Promise<LastMeal[]> {
      const from = addDays(day, -14);
      return lastMealsByType(await meals.list((r) => mine(r) && r.day >= from && r.day < day), day);
    },

    /**
     * "Eat again": the user's own foods ranked by frequency and recency within a meal type (last 30 days up to
     * `day`). Returns nothing with fewer than `EAT_AGAIN_MIN` foods, so the chips only show once they are useful.
     */
    async eatAgain(day: string, mealType: MealType, limit = EAT_AGAIN_MAX): Promise<Food[]> {
      const from = addDays(day, -EAT_AGAIN_DAYS);
      const [rows, own] = await Promise.all([meals.list((r) => mine(r) && r.day >= from && r.day <= day), foods.list((f) => f.owner_id === LOCAL_USER_ID)]);
      const byId = new Map(own.map((f) => [f.id, f]));
      const ranked = rankLoggedFoods(
        rows.flatMap((r) => (r.food_id && byId.has(r.food_id) ? [{ day: r.day, mealType: r.meal_type, foodId: r.food_id, name: r.name, grams: r.grams, kcal: r.kcal ?? 0 }] : [])),
        { today: day, mealType },
      );
      const all = ranked.flatMap((r) => (r.foodId ? [byId.get(r.foodId)!] : []));
      return all.length >= EAT_AGAIN_MIN ? all.slice(0, limit) : [];
    },

    /** Own product with this barcode (EAN/UPC compared in canonical form), so a known code needs no network. */
    async foodByBarcode(code: string): Promise<Food | null> {
      const wanted = normalizeBarcode(code);
      if (wanted === null) return null;
      return (await foods.list((f) => f.owner_id === LOCAL_USER_ID && normalizeBarcode(f.barcode) === wanted))[0] ?? null;
    },

    /** How often each food was logged in the last `FREQUENT_FOOD.days` days up to `day` (food id → count), for search ranking. */
    async foodUsage(day: string): Promise<Map<string, number>> {
      const from = addDays(day, -FREQUENT_FOOD.days);
      return foodUsageCounts(await meals.list((r) => mine(r) && r.day >= from && r.day <= day), from, day);
    },

    /** Ostatnio jedzone własne produkty (najnowsze najpierw, bez powtórzeń, tylko istniejące). */
    async recentFoods(limit = 8): Promise<Food[]> {
      const [rows, own] = await Promise.all([meals.list(mine), foods.list((f) => f.owner_id === LOCAL_USER_ID)]);
      const byId = new Map(own.map((f) => [f.id, f]));
      const out: Food[] = [];
      for (let i = rows.length - 1; i >= 0 && out.length < limit; i--) {
        const food = byId.get(rows[i]!.food_id ?? "");
        if (food && !out.includes(food)) out.push(food);
      }
      return out;
    },

    async favoriteFoodIds(): Promise<Set<string>> {
      return new Set((await favorites.list(mine)).map((f) => f.food_id));
    },

    /** Przełącza ulubiony produkt; zwraca nowy stan (true = ulubiony). */
    async toggleFavorite(foodId: string): Promise<boolean> {
      const current = await favorites.list((f) => mine(f) && f.food_id === foodId);
      if (current.length > 0) {
        for (const f of current) await favorites.remove(f.id);
        return false;
      }
      await favorites.insert({ user_id: LOCAL_USER_ID, food_id: foodId });
      return true;
    },

    async ownTemplates(): Promise<MealTemplate[]> {
      const rows = await templates.list(mine);
      return rows.sort((a, b) => a.name.localeCompare(b.name, "pl"));
    },

    /** Zapisuje zestaw pozycji (np. całe śniadanie) jako jeden szablon posiłku. */
    async saveTemplate(name: string, mealType: MealType | null, items: MealTemplateItem[]) {
      const existing = (await templates.list(mine)).map((t) => t.name);
      return templates.insert({
        user_id: LOCAL_USER_ID,
        name: uniqueTemplateName(name, existing) || "Szablon",
        meal_type: mealType,
        items: items.map((i) => ({ ...i, name: i.name.trim() })) as unknown as Json,
      });
    },

    /** Dodaje pozycje szablonu do dnia (do pory szablonu albo wskazanej); zwraca liczbę dodanych wpisów. */
    async applyTemplate(id: string, day: string, mealType?: MealType | null, scale = 1, eatenAt: string | null = null) {
      return (await this.applyTemplateTracked(id, day, mealType, scale, eatenAt)).length;
    },

    /**
     * Like `applyTemplate`, but returns the ids of the new entries so exactly this application can be undone.
     * `eatenAt` = when it was eaten (#2239; the callers pass now for today); none = without a time.
     */
    async applyTemplateTracked(id: string, day: string, mealType?: MealType | null, scale = 1, eatenAt: string | null = null) {
      const template = await templates.get(id);
      if (!template) return [];
      const items = scaleTemplateItems(parseTemplateItems(template.items), scale);
      const type = mealType ?? template.meal_type ?? "snack";
      const ids: string[] = [];
      for (const item of items) ids.push((await meals.insert(mealRow({ ...item, day, meal_type: type, eaten_at: eatenAt }))).id);
      return ids;
    },

    /** Renames a template; the name is normalised and made unique among the user's other templates. Returns the saved name ("" = rejected). */
    async renameTemplate(id: string, name: string): Promise<string> {
      const template = await templates.get(id);
      if (!template) return "";
      const others = (await templates.list(mine)).filter((t) => t.id !== id).map((t) => t.name);
      const next = uniqueTemplateName(name, others);
      if (next === "") return "";
      await templates.update(id, { name: next });
      return next;
    },

    removeTemplate(id: string) {
      return templates.remove(id);
    },

    async waterFor(day: string): Promise<number> {
      const rows = await water.list((w) => mine(w) && w.day === day);
      return rows.reduce((sum, w) => sum + w.ml, 0);
    },

    /** Stored water values for days in [from, to] (days without a row are absent). */
    async waterBetween(from: string, to: string): Promise<{ day: string; ml: number }[]> {
      const rows = await water.list((w) => mine(w) && w.day >= from && w.day <= to);
      const byDay = new Map<string, number>();
      for (const w of rows) byDay.set(w.day, (byDay.get(w.day) ?? 0) + w.ml);
      return [...byDay].map(([day, ml]) => ({ day, ml }));
    },

    /** Dodaje (albo odejmuje) wodę w danym dniu; zwraca nowy stan w ml (0…10 000). */
    addWater(day: string, deltaMl: number): Promise<number> {
      // Serialised per repo: two quick taps must not both read "no row" and insert twice.
      const run = waterQueue.then(async () => {
        const rows = await water.list((w) => mine(w) && w.day === day);
        const [current, ...extra] = rows;
        const ml = addWaterMl(rows.reduce((sum, w) => sum + w.ml, 0), deltaMl);
        if (current) {
          await water.update(current.id, { ml });
          for (const dup of extra) await water.remove(dup.id);
        } else await water.insert({ user_id: LOCAL_USER_ID, day, ml });
        return ml;
      });
      waterQueue = run.then(() => undefined, () => undefined);
      return run;
    },

    /** Własne produkty użytkownika (także zapisane z Open Food Facts), alfabetycznie. */
    async ownFoods() {
      const rows = await foods.list((f) => f.owner_id === LOCAL_USER_ID);
      return rows.sort((a, b) => a.name.localeCompare(b.name, "pl"));
    },

    /** Nowy własny produkt; produkt z OFF o tym samym kodzie nie jest dublowany. */
    async addFood(input: FoodInput) {
      if (input.off_code) {
        const existing = (await foods.list((f) => f.owner_id === LOCAL_USER_ID && f.off_code === input.off_code))[0];
        if (existing) return existing;
      }
      return foods.insert({
        owner_id: LOCAL_USER_ID,
        source: "user",
        name: input.name.trim(),
        brand: input.brand ?? null,
        barcode: input.barcode ?? null,
        off_code: input.off_code ?? null,
        kcal_per_100g: input.kcal_per_100g,
        protein_g_per_100g: input.protein_g_per_100g ?? null,
        carbs_g_per_100g: input.carbs_g_per_100g ?? null,
        sugar_g_per_100g: input.sugar_g_per_100g ?? null,
        fat_g_per_100g: input.fat_g_per_100g ?? null,
        fiber_g_per_100g: input.fiber_g_per_100g ?? null,
        salt_g_per_100g: input.salt_g_per_100g ?? null,
        serving_g: input.serving_g ?? null,
        piece_g: input.piece_g ?? null,
        glycemic_index: input.glycemic_index ?? null,
        nova_group: input.nova_group ?? null,
      });
    },

    /**
     * Własny produkt bez kodu OFF (np. produkt podstawowy z USDA): ten sam produkt — ta sama nazwa, brak marki
     * i te same kcal na 100 g — nie jest dublowany przy kolejnych posiłkach.
     */
    async findOrAddFood(input: FoodInput) {
      if (input.off_code) return this.addFood(input);
      const name = input.name.trim();
      const brand = input.brand?.trim() || null;
      const existing = (
        await foods.list((f) => f.owner_id === LOCAL_USER_ID && !f.off_code && f.name === name && (f.brand || null) === brand && f.kcal_per_100g === input.kcal_per_100g)
      )[0];
      return existing ?? this.addFood({ ...input, name, brand });
    },

    /** Edycja własnego produktu (np. porcja, sztuka, IG). Kod OFF i źródło zostają. */
    updateFood(id: string, patch: Partial<Omit<FoodInput, "off_code">>) {
      return foods.update(id, patch);
    },

    /** Usuwa produkt i jego wpis w ulubionych (jak `on delete cascade` w bazie). */
    async removeFood(id: string) {
      for (const f of await favorites.list((row) => row.food_id === id)) await favorites.remove(f.id);
      return foods.remove(id);
    },

    async ownRecipes() {
      const rows = await recipes.list(mine);
      return rows.sort((a, b) => a.name.localeCompare(b.name, "pl"));
    },

    addRecipe(input: RecipeInput) {
      return recipes.insert({
        user_id: LOCAL_USER_ID,
        name: input.name.trim(),
        servings: input.servings,
        ingredients: input.ingredients.map((i) => ({ food_id: i.food_id, grams: i.grams })) as Json,
        instructions: input.instructions ?? null,
      });
    },

    removeRecipe(id: string) {
      return recipes.remove(id);
    },

    async getSettings(): Promise<NutritionSettings | null> {
      return (await settings.list(mine))[0] ?? null;
    },

    async saveSettings(input: SettingsInput): Promise<NutritionSettings> {
      const current = (await settings.list(mine))[0];
      // The profile is the source of truth; the copy here is what a coach with access to the diet reads.
      const body = await this.profileBody();
      const values = { ...input, birth_year: body?.birth_year ?? input.birth_year, height_cm: body?.height_cm ?? input.height_cm };
      return current ? settings.update(current.id, values) : settings.insert({ user_id: LOCAL_USER_ID, ...values });
    },

    async getDay(day: string): Promise<NutritionDay | null> {
      return (await days.list((d) => mine(d) && d.day === day))[0] ?? null;
    },

    async saveDay(day: string, patch: Partial<Pick<NutritionDay, "kind" | "run_km">>): Promise<NutritionDay> {
      const current = (await days.list((d) => mine(d) && d.day === day))[0];
      if (current) return days.update(current.id, patch);
      return days.insert({ user_id: LOCAL_USER_ID, day, kind: patch.kind ?? null, run_km: patch.run_km ?? null });
    },

    /** Rok urodzenia i wzrost z profilu albo null, gdy profilu jeszcze nie ma w magazynie. */
    async profileBody(): Promise<ProfileBody | null> {
      const profiles = await optionalCollection<Tables<"profiles">>(store, "profiles", options);
      const row = profiles ? await profiles.get(LOCAL_USER_ID) : null;
      return row ? { birth_year: row.birth_year, height_cm: row.height_cm } : null;
    },

    /** Wpisy planu na dzień albo null, gdy modułu planu jeszcze nie ma w magazynie. */
    async planDaysFor(day: string): Promise<Tables<"plan_days">[] | null> {
      const plan = await optionalCollection<Tables<"plan_days">>(store, "plan_days", options);
      return plan ? plan.listBetween("day", day, day, mine) : null;
    },

    /**
     * Typy dni tygodnia (pon.–niedz.) zawierającego `day`: ręczne wybory z żywienia i wpisy planu.
     * Do przenoszenia deficytu z dni akcentu na dni wolne i spokojne (resolveNutritionDay, pole `week`).
     */
    async weekFor(day: string): Promise<NutritionWeek> {
      const dates = new Set(weekDates(day));
      const plan = await optionalCollection<Tables<"plan_days">>(store, "plan_days", options);
      const acts = await optionalCollection<Tables<"activities">>(store, "activities", options);
      return {
        nutritionDays: await days.list((d) => mine(d) && dates.has(d.day)),
        planDays: plan ? await plan.list((p) => mine(p) && dates.has(p.day)) : null,
        activities: acts ? await acts.list((a) => mine(a) && dates.has(a.local_date)) : null,
      };
    },

    /** Posiłki z zakresu [from, to] (kalendarz żywienia). */
    mealsBetween(from: string, to: string) {
      return meals.listBetween("day", from, to, mine);
    },

    /** Ręczne typy dni z zakresu [from, to]. */
    nutritionDaysBetween(from: string, to: string) {
      return days.listBetween("day", from, to, mine);
    },

    /** Wpisy planu z zakresu [from, to] albo null, gdy planu jeszcze nie ma w magazynie. */
    async planDaysBetween(from: string, to: string): Promise<Tables<"plan_days">[] | null> {
      const plan = await optionalCollection<Tables<"plan_days">>(store, "plan_days", options);
      return plan ? plan.listBetween("day", from, to, mine) : null;
    },

    /** Aktywności z dziennika z danego dnia albo null, gdy dziennika jeszcze nie ma w magazynie. */
    async activitiesFor(day: string): Promise<Tables<"activities">[] | null> {
      const activities = await optionalCollection<Tables<"activities">>(store, "activities", options);
      return activities ? activities.listBetween("local_date", day, day, mine) : null;
    },

    /** Aktywności z dziennika z zakresu [from, to] albo null, gdy dziennika jeszcze nie ma w magazynie. */
    async activitiesBetween(from: string, to: string): Promise<Tables<"activities">[] | null> {
      const activities = await optionalCollection<Tables<"activities">>(store, "activities", options);
      return activities ? activities.listBetween("local_date", from, to, mine) : null;
    },

    /** Eksport i usunięcie danych żywienia (moduł konta zbiera to ze wszystkich repozytoriów). */
    async exportAll() {
      return {
        meals: await meals.exportAll(),
        foods: await foods.exportAll(),
        recipes: await recipes.exportAll(),
        nutrition_settings: await settings.exportAll(),
        nutrition_days: await days.exportAll(),
        food_favorites: await favorites.exportAll(),
        meal_templates: await templates.exportAll(),
        water_days: await water.exportAll(),
      };
    },

    async clear() {
      await Promise.all([meals, foods, recipes, settings, days, favorites, templates, water].map((c) => c.clear()));
    },
  };
}

export type NutritionRepo = ReturnType<typeof createNutritionRepo>;
