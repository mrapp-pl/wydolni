// Import dziennika jedzenia z CSV (Polish and English exports): pure mapping, no I/O, nothing is written here.
// Wynik trafia do istniejącego wzorca „podgląd i potwierdzenie”: wiersze + błędy per wiersz.

import { isIsoDate } from "./calendar";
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
}

type Field = "day" | "mealType" | "name" | "grams" | "energy" | "protein" | "carbs" | "fat";

const ALIASES: Record<Field, readonly string[]> = {
  day: ["data", "dzien", "date", "day"],
  mealType: ["posilek", "pora", "rodzaj posilku", "meal", "meal type", "mealtype"],
  name: ["nazwa", "produkt", "name", "food", "food name", "item"],
  grams: ["ilosc g", "gramy", "waga g", "porcja g", "grams", "amount g", "weight g", "quantity g"],
  energy: ["kalorie", "kalorie kcal", "energia", "energia kcal", "energia kj", "kcal", "kj", "calories", "calories kcal", "energy", "energy kcal", "energy kj"],
  protein: ["bialko", "bialko g", "protein", "protein g", "proteins"],
  carbs: ["weglowodany", "weglowodany g", "carbs", "carbs g", "carbohydrates", "carbohydrate g", "carbohydrates g"],
  fat: ["tluszcze", "tluszcz", "tluszcze g", "fat", "fat g", "fats", "total fat"],
};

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

/** Małe litery, bez polskich znaków i interpunkcji — porównanie nagłówków i pór posiłku. */
function norm(value: string): string {
  return value
    .replace(/^﻿/, "")
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function detectDelimiter(headerLine: string): ";" | "," | "\t" {
  const count = (ch: string) => {
    let n = 0;
    let quoted = false;
    for (const c of headerLine) {
      if (c === '"') quoted = !quoted;
      else if (c === ch && !quoted) n++;
    }
    return n;
  };
  const semi = count(";");
  const tab = count("\t");
  const comma = count(",");
  if (semi >= tab && semi >= comma && semi > 0) return ";";
  if (tab >= comma && tab > 0) return "\t";
  return ",";
}

/** Rozbija tekst CSV na wiersze pól (cudzysłowy, "" jako cudzysłów, nowe linie w polach). */
function splitRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Liczba z przecinkiem lub kropką dziesiętną; null = pusta, NaN = niepoprawna. */
function parseNumber(raw: string): number | null {
  const t = raw.trim().replace(/\s/g, "").replace(/(kcal|kj|g)$/i, "");
  if (t === "") return null;
  if (!/^-?\d+([.,]\d+)?$/.test(t)) return Number.NaN;
  return Number(t.replace(",", "."));
}

/** Dzień z `YYYY-MM-DD`, `DD.MM.YYYY` lub `DD/MM/YYYY` (europejska kolejność); nic poza tym. */
function parseDay(raw: string): string | null {
  const t = raw.trim();
  let iso: string | null = null;
  const a = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(t);
  const b = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(t);
  if (a) iso = `${a[1]}-${a[2]}-${a[3]}`;
  else if (b) iso = `${b[3]}-${(b[2] ?? "").padStart(2, "0")}-${(b[1] ?? "").padStart(2, "0")}`;
  return iso !== null && isIsoDate(iso) ? iso : null;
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
  if (index.name === undefined) return fail("no_name_column", delimiter);
  const energyUnit: "kcal" | "kJ" = /\bkj\b/.test(normalized[index.energy] ?? "") ? "kJ" : "kcal";

  const entries: FoodLogEntry[] = [];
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
    const name = (cell(r, "name") ?? "").trim();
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
    const grams = optional("grams", MAX_GRAMS);
    const protein = optional("protein", MAX_GRAMS);
    const carbs = optional("carbs", MAX_GRAMS);
    const fat = optional("fat", MAX_GRAMS);
    if (bad) {
      errors.push({ line, ...(bad as { reason: NutritionCsvErrorReason; column: string }) });
      continue;
    }

    entries.push({
      day,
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

  return { entries, errors, fileError: null, delimiter, energyUnit };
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
