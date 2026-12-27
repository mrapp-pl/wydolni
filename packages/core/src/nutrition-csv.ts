// Import dziennika jedzenia z CSV (Polish and English exports): pure mapping, no I/O, nothing is written here.
// Wynik trafia do istniejącego wzorca „podgląd i potwierdzenie”: wiersze + błędy per wiersz.

import { detectDelimiter, norm, parseDay, parseNumber, splitRows } from "./csv-util";
import { mealTimeToIso } from "./eating-window";
import { type FoodLogEntry } from "./food-log";
import { round1 } from "./round";

const KJ_PER_KCAL = 4.184;
const MAX_ROWS = 20000;
const MAX_KCAL = 10000;
const MAX_GRAMS = 5000;
const MEAL_TYPES = ["breakfast", "second_breakfast", "lunch", "dinner", "snack"] as const;

export type NutritionCsvErrorReason =
  | "bad_day"
  | "missing_name"
  | "missing_energy"
  | "bad_number"
  | "out_of_range";

export interface NutritionCsvRowError {
  /** numer wiersza w pliku, licząc nagłówek jako 1 */
  line: number;
  reason: NutritionCsvErrorReason;
  column?: string;
}

export type NutritionCsvFileError = "empty" | "no_header" | "no_energy_column" | "no_day_column" | "no_name_column" | "too_many_rows";

export interface NutritionCsvResult {
  entries: FoodLogEntry[];
  errors: NutritionCsvRowError[];
  /** błąd całego pliku — wtedy `entries` jest puste */
  fileError: NutritionCsvFileError | null;
  delimiter: ";" | "," | "\t" | null;
  energyUnit: "kcal" | "kJ" | null;
  /** Recognised column layout (by header names only); `null` on a file error. */
  layout: NutritionCsvLayout | null;
  /** the file has a meal-time column with real times (they become `eatenAt`); false when every time is the 00:00 placeholder */
  timeColumn: boolean;
}

/**
 * Header layouts recognised for the preview. Detection uses header names only, so a file merely resembling an app's
 * export is labelled "…-style"; unknown headers fall back to "generic" and are mapped by the alias table.
 * - `meal-totals`: no food-name column, one row per meal (calories per meal) — the meal name becomes the entry name.
 */
export type NutritionCsvLayout = "cronometer-style" | "yazio-style" | "polish-diary" | "meal-totals" | "generic";

type Field = "day" | "time" | "mealType" | "name" | "grams" | "energy" | "protein" | "carbs" | "fat";

const ALIASES: Record<Field, readonly string[]> = {
  day: ["data", "dzien", "date", "day"],
  time: ["godzina", "godz", "czas", "pora godzina", "time", "hour", "meal time", "time of day"],
  mealType: ["posilek", "pora", "pora dnia", "rodzaj posilku", "meal", "meal type", "mealtype", "group", "meal group", "daytime"],
  name: ["nazwa", "produkt", "nazwa produktu", "name", "food", "food name", "item"],
  grams: ["ilosc g", "gramy", "waga", "gramatura", "waga g", "porcja g", "grams", "amount g", "weight g", "quantity g", "amount"],
  energy: ["kalorie", "kalorie kcal", "energia", "energia kcal", "energia kj", "kcal", "kj", "calories", "calories kcal", "energy", "energy kcal", "energy kj"],
  protein: ["bialko", "bialko g", "protein", "protein g", "proteins"],
  carbs: ["weglowodany", "weglowodany g", "carbs", "carbs g", "carbohydrates", "carbohydrate g", "carbohydrates g"],
  fat: ["tluszcze", "tluszcz", "tluszcze g", "fat", "fat g", "fats", "total fat"],
};

function detectLayout(normalized: readonly string[], hasName: boolean): NutritionCsvLayout {
  const has = (h: string) => normalized.includes(h);
  if (!hasName) return "meal-totals";
  if (has("daytime")) return "yazio-style";
  if (has("food name") && has("group")) return "cronometer-style";
  if (has("posilek") || has("nazwa produktu")) return "polish-diary";
  return "generic";
}

const MEAL_ALIASES: Record<string, (typeof MEAL_TYPES)[number]> = {
  sniadanie: "breakfast",
  breakfast: "breakfast",
  "drugie sniadanie": "second_breakfast",
  "second breakfast": "second_breakfast",
  brunch: "second_breakfast",
  obiad: "lunch",
  lunch: "lunch",
  kolacja: "dinner",
  dinner: "dinner",
  supper: "dinner",
  przekaska: "snack",
  snack: "snack",
  snacks: "snack",
};

/** "100 g" / "100,5g" → grams; anything else (other unit, plain number, empty, out of range) → null. */
function mixedUnitGrams(raw: string): number | null {
  const t = raw.trim();
  if (!/^\d+([.,]\d+)?\s*g$/i.test(t)) return null;
  const v = Number(t.replace(/\s*g$/i, "").replace(",", "."));
  return v >= 0 && v <= MAX_GRAMS ? v : null;
}

/**
 * Meal time cell → `HH:MM` (24 h): "7:30", "07:30", "07.30", "7:30 AM", "7.30pm", "19:05:00". Anything else → null
 * (the row still imports, just without a time).
 */
export function parseMealClock(raw: string | undefined): string | null {
  const m = /^(\d{1,2})[:.](\d{2})(?::\d{2})?\s*([AaPp]\.?[Mm]\.?)?$/.exec((raw ?? "").trim());
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (/^p/i.test(m[3]) ? 12 : 0);
  }
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function mealTypeFrom(raw: string | undefined): FoodLogEntry["mealType"] {
  if (raw === undefined) return "snack";
  return MEAL_ALIASES[norm(raw)] ?? "snack";
}

/**
 * Mapuje eksport dziennika jedzenia (CSV) na wpisy dziennika. Wykrywa separator, przecinek dziesiętny
 * i kJ vs kcal (z nagłówka kolumny energii). Złe wiersze są pomijane i zgłaszane; nic nie jest zapisywane.
 * Brak kolumny pory posiłku = „snack”; nieznana pora też.
 */
export function mapNutritionCsv(text: string): NutritionCsvResult {
  const fail = (fileError: NutritionCsvFileError, delimiter: NutritionCsvResult["delimiter"] = null): NutritionCsvResult => ({
    entries: [],
    errors: [],
    fileError,
    delimiter,
    energyUnit: null,
    layout: null,
    timeColumn: false,
  });
  const body = text.replace(/^﻿/, "");
  if (body.trim() === "") return fail("empty");
  const firstLine = body.split(/\r\n|\n|\r/, 1)[0] ?? "";
  const delimiter = detectDelimiter(firstLine);
  const rows = splitRows(body, delimiter);
  const header = rows[0];
  if (!header || header.every((h) => h.trim() === "")) return fail("no_header", delimiter);
  if (rows.length - 1 > MAX_ROWS) return fail("too_many_rows", delimiter);

  const normalized = header.map(norm);
  const index: Partial<Record<Field, number>> = {};
  for (const field of Object.keys(ALIASES) as Field[]) {
    const i = normalized.findIndex((h, pos) => ALIASES[field].includes(h) && !Object.values(index).includes(pos));
    if (i >= 0) index[field] = i;
  }
  if (index.energy === undefined) return fail("no_energy_column", delimiter);
  if (index.day === undefined) return fail("no_day_column", delimiter);
  // Per-meal totals (no food-name column) are accepted only when a meal column tells the rows apart.
  if (index.name === undefined && index.mealType === undefined) return fail("no_name_column", delimiter);
  const layout = detectLayout(normalized, index.name !== undefined);
  const energyUnit: "kcal" | "kJ" = /\bkj\b/.test(normalized[index.energy] ?? "") ? "kJ" : "kcal";

  const entries: FoodLogEntry[] = [];
  const clocks: string[] = []; // readable times of the imported entries
  const errors: NutritionCsvRowError[] = [];
  const cell = (r: string[], field: Field): string | undefined => (index[field] === undefined ? undefined : r[index[field] as number]);

  for (let n = 1; n < rows.length; n++) {
    const r = rows[n] as string[];
    if (r.every((c) => c.trim() === "")) continue;
    const line = n + 1;

    const day = parseDay(cell(r, "day") ?? "");
    if (day === null) {
      errors.push({ line, reason: "bad_day", column: "day" });
      continue;
    }
    const name = (index.name === undefined ? (cell(r, "mealType") ?? "") : (cell(r, "name") ?? "")).trim();
    if (name === "") {
      errors.push({ line, reason: "missing_name", column: "name" });
      continue;
    }
    const energyRaw = parseNumber(cell(r, "energy") ?? "");
    if (energyRaw === null) {
      errors.push({ line, reason: "missing_energy", column: "energy" });
      continue;
    }
    if (Number.isNaN(energyRaw)) {
      errors.push({ line, reason: "bad_number", column: "energy" });
      continue;
    }
    const kcal = energyUnit === "kJ" ? energyRaw / KJ_PER_KCAL : energyRaw;
    if (kcal < 0 || kcal > MAX_KCAL) {
      errors.push({ line, reason: "out_of_range", column: "energy" });
      continue;
    }

    let bad: { reason: NutritionCsvErrorReason; column: string } | null = null;
    const optional = (field: Field, max: number): number | null => {
      const v = parseNumber(cell(r, field) ?? "");
      if (v === null) return null;
      if (Number.isNaN(v)) {
        bad ??= { reason: "bad_number", column: field };
        return null;
      }
      if (v < 0 || v > max) {
        bad ??= { reason: "out_of_range", column: field };
        return null;
      }
      return v;
    };
    // A bare "Amount" column mixes units ("100 g", "1 slice"): only an explicit grams value counts, other units mean "unknown".
    const gramsRaw = cell(r, "grams");
    const gramsFromMixedUnits = index.grams !== undefined && normalized[index.grams] === "amount";
    const grams = gramsFromMixedUnits ? mixedUnitGrams(gramsRaw ?? "") : optional("grams", MAX_GRAMS);
    const protein = optional("protein", MAX_GRAMS);
    const carbs = optional("carbs", MAX_GRAMS);
    const fat = optional("fat", MAX_GRAMS);
    if (bad) {
      errors.push({ line, ...(bad as { reason: NutritionCsvErrorReason; column: string }) });
      continue;
    }

    // The time is optional: an unreadable cell keeps the row, just without `eatenAt` (Warsaw local time → UTC).
    const clock = parseMealClock(cell(r, "time"));
    const eatenAt = clock ? mealTimeToIso(day, clock) : null;
    if (clock) clocks.push(clock);
    entries.push({
      day,
      ...(eatenAt ? { eatenAt } : {}),
      mealType: mealTypeFrom(cell(r, "mealType")),
      foodId: null,
      name: name.slice(0, 120),
      grams: grams === null ? null : round1(grams),
      kcal: Math.round(kcal),
      proteinG: protein === null ? null : round1(protein),
      carbsG: carbs === null ? null : round1(carbs),
      fatG: fat === null ? null : round1(fat),
    });
  }

  // Some diaries write 00:00 when no time is known. If that is the only time in the file, it is a placeholder: import
  // without times. Next to other times a midnight snack is plausible, so 00:00 stays.
  const placeholder = clocks.length > 0 && clocks.every((c) => c === "00:00");
  if (placeholder) for (const e of entries) delete e.eatenAt;

  return { entries, errors, fileError: null, delimiter, energyUnit, layout, timeColumn: index.time !== undefined && !placeholder };
}

/** Maximum accepted CSV file size (bytes); larger files are refused before parsing. */
export const NUTRITION_CSV_MAX_BYTES = 2_000_000;

export interface ExistingMealKey {
  day: string;
  name: string;
  kcal: number | null;
}

const dedupeKey = (day: string, name: string, kcal: number | null): string => `${day}\u0000${name.trim().toLowerCase()}\u0000${Math.round(kcal ?? 0)}`;

export interface NutritionCsvDedupe {
  /** Entries not yet in the log. */
  fresh: FoodLogEntry[];
  /** Entries matching an already logged meal (same day, name and kcal). */
  duplicates: number;
}

/**
 * Re-importing the same file must add nothing: an entry is a duplicate when the log already holds a meal with the
 * same day, name (case-insensitive) and kcal. Matching is one-to-one, so two identical file rows need two logged meals.
 */
export function dedupeNutritionCsvEntries(entries: readonly FoodLogEntry[], existing: readonly ExistingMealKey[]): NutritionCsvDedupe {
  const available = new Map<string, number>();
  for (const m of existing) {
    const k = dedupeKey(m.day, m.name, m.kcal);
    available.set(k, (available.get(k) ?? 0) + 1);
  }
  const fresh: FoodLogEntry[] = [];
  let duplicates = 0;
  for (const e of entries) {
    const k = dedupeKey(e.day, e.name, e.kcal);
    const left = available.get(k) ?? 0;
    if (left > 0) {
      available.set(k, left - 1);
      duplicates += 1;
    } else {
      fresh.push(e);
    }
  }
  return { fresh, duplicates };
}

export interface NutritionCsvSaveOutcome {
  /** Entries stored before the first failure (all of them when `failed` is false). */
  saved: number;
  total: number;
  failed: boolean;
}

/**
 * Stores entries one by one and never throws: on the first failure it stops and reports how many were saved, so the
 * screen can refresh the day and say "saved X of Y". Re-picking the file is safe because dedupe skips what is already logged.
 */
export async function saveNutritionCsvEntries(
  entries: readonly FoodLogEntry[],
  add: (entry: FoodLogEntry) => Promise<unknown>,
): Promise<NutritionCsvSaveOutcome> {
  let saved = 0;
  for (const entry of entries) {
    try {
      await add(entry);
    } catch {
      return { saved, total: entries.length, failed: true };
    }
    saved += 1;
  }
  return { saved, total: entries.length, failed: false };
}
