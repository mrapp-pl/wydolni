// Eksport miesięczny do arkusza (XLSX) z danych lokalnych: dzienniki z wybranego miesiąca (kalorie, waga i aktywność,
// treningi, plan vs wykonanie) oraz stan na dziś (starty, buty, produkty). Liczby liczy @wydolni/core; teksty
// (nazwy arkuszy, kolumn, typów) podaje aplikacja z plików tłumaczeń — warstwa danych nie ma tekstów UI.
// Plik powstaje na urządzeniu; nic nie jest wysyłane.

import { mealTimeInputOf } from "@wydolni/core/eating-window";
import { isBeforeQualityMeal, dayQuality, dayScore } from "@wydolni/core/meal-score";
import { round1 } from "@wydolni/core/round";
import { mealTotals, type DayKind } from "@wydolni/core/meals";
import { summarizeShoes, type ShoeWear } from "@wydolni/core/shoes";
import { formatDuration, formatPace, paceFrom } from "@wydolni/core/time";
import type { Enums, Tables } from "@wydolni/db";
import { localCollection, type CollectionOptions } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { type Food, type Meal, type MealType, MEAL_TYPES, type NutritionDay } from "./nutrition";
import { nutritionSettingsCollection } from "./nutrition-settings";
import { todayLocal } from "@wydolni/core/calendar";
import { activeGoalEnergy, goalChangeOn } from "./goal-energy";
import { RUN_SPORTS, resolveNutritionDay, scoreMeals } from "./nutrition-day";
import { optionalCollection } from "./optional";
import { catalogCodeFromId } from "./plan";
import type { KeyValueStore } from "./store";
import { ownStrengthMinutesReader } from "./strength-calendar";
import { buildXlsx, type Cell, type Sheet } from "./xlsx";

export const EXPORT_SHEETS = ["calories", "body", "training", "planVsDone", "races", "shoes", "foods"] as const;
export type ExportSheet = (typeof EXPORT_SHEETS)[number];

export const EXPORT_COLUMNS = [
  "date",
  "meal",
  "mealTime",
  "name",
  "amount",
  "grams",
  "kcal",
  "protein",
  "carbs",
  "fat",
  "sugar",
  "fiber",
  "sodium",
  "mealScore",
  "dayKind",
  "targetKcal",
  "balanceKcal",
  "dayScore",
  "water",
  "waterTarget",
  "weight",
  "steps",
  "sleep",
  "rhr",
  "hrv",
  "readiness",
  "runKm",
  "sport",
  "distanceKm",
  "duration",
  "pace",
  "avgHr",
  "maxHr",
  "elevation",
  "rpe",
  "shoe",
  "notes",
  "unit",
  "plannedKm",
  "doneKm",
  "diffKm",
  "status",
  "race",
  "raceDistanceKm",
  "priority",
  "goal",
  "prediction",
  "result",
  "lessons",
  "role",
  "mileageKm",
  "limitKm",
  "wear",
  "brand",
  "per100Kcal",
  "per100Protein",
  "per100Carbs",
  "per100Fat",
  "per100Sugar",
  "per100Fiber",
  "per100Salt",
  "servingG",
  "pieceG",
  "gi",
  "nova",
  "barcode",
  "source",
] as const;
export type ExportColumn = (typeof EXPORT_COLUMNS)[number];

/** Teksty eksportu z plików tłumaczeń aplikacji. */
export interface ExportLabels {
  sheet: (key: ExportSheet) => string;
  column: (key: ExportColumn) => string;
  mealType: (type: MealType) => string;
  dayKind: (kind: DayKind) => string;
  sport: (sport: Enums<"activity_sport">) => string;
  planStatus: (status: Enums<"plan_day_status">) => string;
  racePriority: (priority: Enums<"race_priority">) => string;
  shoeRole: (role: Enums<"shoe_role">) => string;
  shoeWear: (wear: ShoeWear) => string;
  /** „g”, „porcja”, „szt.” */
  amountUnit: (unit: "g" | "serving" | "piece", value: string) => string;
  /** atrybucja ODbL w kolumnie źródła */
  offSource: string;
  ownSource: string;
}

type Activity = Tables<"activities">;
type PlanDay = Tables<"plan_days">;
type Race = Tables<"races">;
type RaceResult = Tables<"race_results">;
type Shoe = Tables<"shoes">;
type Wellness = Tables<"wellness_days">;
type Profile = Tables<"profiles">;

const km = (meters: number | null | undefined) => (meters === null || meters === undefined ? null : Math.round(meters / 10) / 100);
const dateCell = (day: string): Cell => ({ date: day });

/** "YYYY-MM" → wszystkie dni miesiąca. */
export function monthDays(month: string): string[] {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) return [];
  const year = Number(m[1]);
  const mon = Number(m[2]);
  const count = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

export const monthlyExportFileName = (month: string) => `wydolni-${month}.xlsx`;

async function rows<T extends { id: string; created_at: string }>(store: KeyValueStore, name: string, options: CollectionOptions) {
  const c = await optionalCollection<T>(store, name, options);
  return c ? c.exportAll() : [];
}

const mine = <T extends { user_id: string }>(r: T) => r.user_id === LOCAL_USER_ID;

/** Arkusze eksportu miesięcznego (dane do `buildXlsx`). */
export interface MonthlyExportOptions extends CollectionOptions {
  /** false: the races sheet has no forecast column (web panel); the phone still exports it */
  raceForecast?: boolean;
}

export async function monthlyExportSheets(
  store: KeyValueStore,
  month: string,
  labels: ExportLabels,
  options: MonthlyExportOptions = {},
): Promise<Sheet[]> {
  const days = monthDays(month);
  if (days.length === 0) throw new Error(`Niepoprawny miesiąc: ${month}`);
  const inMonth = (day: string) => day.startsWith(`${month}-`);
  const col = labels.column;

  const [meals, foods, settingsRows, nutritionDays, water, profiles, wellness, activities, planDays, races, results, shoes] =
    await Promise.all([
      localCollection<Meal>(store, "meals", options).list(mine),
      localCollection<Food>(store, "foods", options).list((f) => f.owner_id === LOCAL_USER_ID),
      nutritionSettingsCollection(store, options).list(mine),
      localCollection<NutritionDay>(store, "nutrition_days", options).list(mine),
      localCollection<Tables<"water_days">>(store, "water_days", options).list(mine),
      rows<Profile>(store, "profiles", options),
      rows<Wellness>(store, "wellness_days", options),
      rows<Activity>(store, "activities", options),
      rows<PlanDay>(store, "plan_days", options),
      rows<Race>(store, "races", options),
      rows<RaceResult>(store, "race_results", options),
      rows<Shoe>(store, "shoes", options),
    ]);
  const hasActivities = (await optionalCollection(store, "activities", options)) !== null;
  const hasPlan = (await optionalCollection(store, "plan_days", options)) !== null;
  const profile = profiles.find((p) => p.id === LOCAL_USER_ID) ?? null;
  const settings = settingsRows[0] ?? null;
  const foodById = new Map(foods.map((f) => [f.id, f]));
  const shoeById = new Map(shoes.map((s) => [s.id, s]));
  const shoeName = (s: Shoe) => s.nickname || `${s.brand} ${s.model}`.trim();

  // Cel dnia jak na ekranie Żywienie: od startu aktywnego celu wagowego deficyt bierzemy z celu.
  const [goalEnergy, strengthMinutes] = await Promise.all([activeGoalEnergy(store, todayLocal(), options), ownStrengthMinutesReader(store, options)]);
  const resolve = (day: string) =>
    resolveNutritionDay({
      day,
      goalKcalChange: goalChangeOn(goalEnergy, day),
      goalFrom: goalEnergy?.from ?? null,
      week: { nutritionDays, planDays: hasPlan ? planDays : null, activities: hasActivities ? activities : null },
      settings,
      profile: profile ? { birth_year: profile.birth_year, height_cm: profile.height_cm } : null,
      nutritionDay: nutritionDays.find((d) => d.day === day) ?? null,
      planDays: hasPlan ? planDays.filter((p) => p.day === day) : null,
      activities: hasActivities ? activities.filter((a) => a.local_date === day) : null,
      strength: strengthMinutes(day, activities),
      wellness,
    });

  // --- 1. Dziennik kalorii (wpis po wpisie, ocena posiłku = cała pora dnia) --------------
  // Within a day and meal type: meals with an eating time (#2205) by time, then the untimed ones in their saved order.
  const timeOf = (m: Meal) => mealTimeInputOf(m.day, m.eaten_at);
  const byTime = (a: Meal, b: Meal) => {
    const ta = timeOf(a);
    const tb = timeOf(b);
    return ta === tb ? 0 : ta === "" ? 1 : tb === "" ? -1 : ta.localeCompare(tb);
  };
  const monthMeals = meals
    .filter((m) => inMonth(m.day))
    .sort((a, b) => a.day.localeCompare(b.day) || MEAL_TYPES.indexOf(a.meal_type) - MEAL_TYPES.indexOf(b.meal_type) || byTime(a, b));
  const kindByDay = new Map<string, DayKind>();
  const kindOf = (day: string) => {
    let k = kindByDay.get(day);
    if (!k) {
      k = resolve(day).kind;
      kindByDay.set(day, k);
    }
    return k;
  };
  const groupScore = new Map<string, number | null>();
  const scoreOf = (day: string, type: MealType) => {
    const key = `${day}|${type}`;
    if (!groupScore.has(key)) {
      const group = monthMeals.filter((m) => m.day === day && m.meal_type === type);
      groupScore.set(key, scoreMeals(group, foodById, isBeforeQualityMeal(type, kindOf(day)))?.score ?? null);
    }
    return groupScore.get(key) ?? null;
  };
  const calories: Sheet = {
    name: labels.sheet("calories"),
    columns: [
      { header: col("date"), width: 12 },
      { header: col("meal"), width: 18 },
      { header: col("mealTime"), width: 9 },
      { header: col("name"), width: 32 },
      { header: col("amount"), width: 14 },
      { header: col("grams") },
      { header: col("kcal") },
      { header: col("protein") },
      { header: col("carbs") },
      { header: col("fat") },
      { header: col("sugar") },
      { header: col("fiber") },
      { header: col("sodium") },
      { header: col("mealScore") },
    ],
    rows: monthMeals.map((m) => [
      dateCell(m.day),
      labels.mealType(m.meal_type),
      timeOf(m) || null,
      m.name,
      m.amount_unit === "serving" || m.amount_unit === "piece"
        ? labels.amountUnit(m.amount_unit, String(m.servings ?? ""))
        : m.servings !== null && m.recipe_id
          ? labels.amountUnit("serving", String(m.servings))
          : m.grams !== null
            ? labels.amountUnit("g", String(m.grams))
            : null,
      m.grams,
      m.kcal,
      m.protein_g,
      m.carbs_g,
      m.fat_g,
      m.sugar_g,
      m.fiber_g,
      m.sodium_mg,
      scoreOf(m.day, m.meal_type),
    ]),
  };

  // --- 2. Waga i aktywność (dzień po dniu, tylko dni z jakimkolwiek wpisem) -------------
  const bodyRows: Cell[][] = [];
  for (const day of days) {
    const dayMeals = monthMeals.filter((m) => m.day === day);
    const w = wellness.find((x) => x.day === day && mine(x));
    const ml = water.find((x) => x.day === day)?.ml ?? null;
    const dayActs = activities.filter((a) => a.local_date === day);
    if (dayMeals.length === 0 && !w && ml === null && dayActs.length === 0) continue;
    const resolved = resolve(day);
    const eaten = mealTotals(dayMeals);
    const quality = dayQuality(dayMeals.map((m) => ({ kcal: m.kcal ?? 0, sugarG: m.sugar_g, fiberG: m.fiber_g, sodiumMg: m.sodium_mg })));
    const scores = MEAL_TYPES.map((t) => ({
      kcal: mealTotals(dayMeals.filter((m) => m.meal_type === t)).kcal,
      score: dayMeals.some((m) => m.meal_type === t) ? scoreOf(day, t) : null,
    }));
    const target = resolved.target?.kcal ?? null;
    bodyRows.push([
      dateCell(day),
      labels.dayKind(resolved.kind),
      target !== null ? Math.round(target) : null,
      dayMeals.length > 0 ? Math.round(eaten.kcal) : null,
      target !== null && dayMeals.length > 0 ? Math.round(eaten.kcal - target) : null,
      dayMeals.length > 0 ? eaten.proteinG : null,
      dayMeals.length > 0 ? eaten.carbsG : null,
      dayMeals.length > 0 ? eaten.fatG : null,
      dayMeals.length > 0 && quality.fiberG.missing < dayMeals.length ? quality.fiberG.value : null,
      dayMeals.length > 0 && quality.sodiumMg.missing < dayMeals.length ? quality.sodiumMg.value : null,
      dayMeals.length > 0 && quality.sugarG.missing < dayMeals.length ? quality.sugarG.value : null,
      dayScore(scores),
      ml,
      resolved.waterTargetMl || null,
      w?.weight_kg ?? null,
      w?.steps ?? null,
      w?.sleep_minutes !== null && w?.sleep_minutes !== undefined ? round1(w.sleep_minutes / 60) : null,
      w?.resting_hr ?? null,
      w?.hrv_ms ?? null,
      w?.readiness ?? null,
      resolved.runKm > 0 ? round1(resolved.runKm) : null,
    ]);
  }
  const body: Sheet = {
    name: labels.sheet("body"),
    columns: (
      ["date", "dayKind", "targetKcal", "kcal", "balanceKcal", "protein", "carbs", "fat", "fiber", "sodium", "sugar", "dayScore", "water", "waterTarget", "weight", "steps", "sleep", "rhr", "hrv", "readiness", "runKm"] as const
    ).map((k) => ({ header: col(k), width: k === "date" ? 12 : undefined })),
    rows: bodyRows,
  };

  // --- 3. Dziennik treningowy --------------------------------------------------------------
  // Dane ze Stravy nie trafiają do pliku (cache ≤ 7 dni — plik byłby trwałą kopią poza naszą kontrolą).
  const monthActs = activities.filter((a) => mine(a) && a.source !== "strava" && inMonth(a.local_date)).sort((a, b) => a.started_at.localeCompare(b.started_at));
  const training: Sheet = {
    name: labels.sheet("training"),
    columns: [
      { header: col("date"), width: 12 },
      { header: col("sport"), width: 16 },
      { header: col("name"), width: 28 },
      { header: col("unit") },
      { header: col("distanceKm") },
      { header: col("duration") },
      { header: col("pace") },
      { header: col("avgHr") },
      { header: col("maxHr") },
      { header: col("elevation") },
      { header: col("rpe") },
      { header: col("shoe"), width: 22 },
      { header: col("notes"), width: 32 },
    ],
    rows: monthActs.map((a) => {
      const dist = km(a.distance_m);
      const pace = a.duration_s && dist ? paceFrom(a.duration_s, dist) : null;
      const shoe = a.shoe_id ? shoeById.get(a.shoe_id) : undefined;
      return [
        dateCell(a.local_date),
        labels.sport(a.sport),
        a.title,
        catalogCodeFromId(a.catalog_unit_id),
        dist,
        a.duration_s ? formatDuration(a.duration_s) : null,
        pace && RUN_SPORTS.has(a.sport) ? formatPace(pace) : null,
        a.avg_hr,
        a.max_hr,
        a.elevation_gain_m,
        a.rpe,
        shoe ? shoeName(shoe) : null,
        a.notes,
      ];
    }),
  };

  // --- 4. Plan vs wykonanie ----------------------------------------------------------------
  const monthPlan = planDays.filter((p) => mine(p) && inMonth(p.day)).sort((a, b) => a.day.localeCompare(b.day) || a.position - b.position);
  const doneByDay = new Map<string, number>();
  for (const a of monthActs) {
    if (RUN_SPORTS.has(a.sport)) doneByDay.set(a.local_date, (doneByDay.get(a.local_date) ?? 0) + (a.distance_m ?? 0));
  }
  const planVsDone: Sheet = {
    name: labels.sheet("planVsDone"),
    columns: [
      { header: col("date"), width: 12 },
      { header: col("unit") },
      { header: col("name"), width: 30 },
      { header: col("plannedKm") },
      { header: col("doneKm") },
      { header: col("diffKm") },
      { header: col("status"), width: 14 },
    ],
    rows: monthPlan.map((p) => {
      const planned = km(p.planned_distance_m);
      const doneM = doneByDay.get(p.day);
      const done = doneM !== undefined ? km(doneM) : null;
      return [
        dateCell(p.day),
        catalogCodeFromId(p.catalog_unit_id),
        p.title,
        planned,
        done,
        planned !== null && done !== null ? Math.round((done - planned) * 100) / 100 : null,
        labels.planStatus(p.status),
      ];
    }),
  };

  // --- 5. Starty (wszystkie, z wynikami) ----------------------------------------------------
  const raceRows = races.filter(mine).sort((a, b) => a.race_date.localeCompare(b.race_date));
  const withForecast = options.raceForecast !== false;
  const racesSheet: Sheet = {
    name: labels.sheet("races"),
    columns: [
      { header: col("date"), width: 12 },
      { header: col("race"), width: 28 },
      { header: col("raceDistanceKm") },
      { header: col("priority") },
      { header: col("goal") },
      ...(withForecast ? [{ header: col("prediction") }] : []),
      { header: col("result") },
      { header: col("lessons"), width: 40 },
      { header: col("notes"), width: 32 },
    ],
    rows: raceRows.map((r) => {
      const result = results.find((x) => x.race_id === r.id);
      return [
        dateCell(r.race_date),
        r.name,
        km(r.distance_m),
        labels.racePriority(r.priority),
        r.goal_time_s ? formatDuration(r.goal_time_s) : null,
        ...(withForecast ? [r.predicted_time_s ? formatDuration(r.predicted_time_s) : null] : []),
        result ? formatDuration(result.official_time_s) : null,
        result?.lessons ?? null,
        r.notes,
      ];
    }),
  };

  // --- 6. Buty --------------------------------------------------------------------------------
  const shoeRows = summarizeShoes(
    shoes.filter(mine),
    activities.filter(mine).map((a) => ({ shoe_id: a.shoe_id, distance_m: a.distance_m })),
  );
  const shoesSheet: Sheet = {
    name: labels.sheet("shoes"),
    columns: [
      { header: col("shoe"), width: 26 },
      { header: col("role"), width: 16 },
      { header: col("mileageKm") },
      { header: col("limitKm") },
      { header: col("wear"), width: 20 },
      { header: col("notes"), width: 32 },
    ],
    rows: shoeRows.map((s) => [
      shoeName(s),
      labels.shoeRole(s.role),
      km(s.summary.distanceM),
      km(s.limit_distance_m),
      labels.shoeWear(s.summary.wear),
      s.notes,
    ]),
  };

  // --- 7. Moje produkty (z atrybucją ODbL przy produktach z Open Food Facts) ----------------
  const foodsSheet: Sheet = {
    name: labels.sheet("foods"),
    columns: [
      { header: col("name"), width: 32 },
      { header: col("brand"), width: 16 },
      { header: col("per100Kcal") },
      { header: col("per100Protein") },
      { header: col("per100Carbs") },
      { header: col("per100Sugar") },
      { header: col("per100Fat") },
      { header: col("per100Fiber") },
      { header: col("per100Salt") },
      { header: col("servingG") },
      { header: col("pieceG") },
      { header: col("gi") },
      { header: col("nova") },
      { header: col("barcode"), width: 16 },
      { header: col("source"), width: 34 },
    ],
    rows: [...foods]
      .sort((a, b) => a.name.localeCompare(b.name, "pl"))
      .map((f) => [
        f.name,
        f.brand,
        f.kcal_per_100g,
        f.protein_g_per_100g,
        f.carbs_g_per_100g,
        f.sugar_g_per_100g,
        f.fat_g_per_100g,
        f.fiber_g_per_100g,
        f.salt_g_per_100g,
        f.serving_g,
        f.piece_g,
        f.glycemic_index,
        f.nova_group,
        f.barcode,
        f.off_code ? labels.offSource : labels.ownSource,
      ]),
  };

  return [calories, body, training, planVsDone, racesSheet, shoesSheet, foodsSheet];
}

/** Plik XLSX eksportu miesięcznego (bajty) i jego nazwa. */
export async function buildMonthlyExport(store: KeyValueStore, month: string, labels: ExportLabels, options: MonthlyExportOptions = {}) {
  const sheets = await monthlyExportSheets(store, month, labels, options);
  return { fileName: monthlyExportFileName(month), bytes: buildXlsx(sheets), sheets };
}
