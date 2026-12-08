// Deterministic "type one line" meal parser (no AI, no network): "2 jajka, kromka chleba, 200 g twarogu"
// → items with a matched food, an amount in grams and a confidence label. Pure logic: it never computes
// kcal (callers pass the grams to `scaleFood`) and never saves anything — the user confirms every item.

import { DISH_FOODS, SEARCHABLE_FOODS } from "./polish-dishes";

/** A food the parser may match: generic foods and the user's own foods share this shape. */
export interface LineFood {
  id: string;
  name: string;
  aliases?: readonly string[];
  /** Weight of one piece / slice (g) or null/undefined when unknown. */
  pieceG?: number | null;
  /** Weight of one serving (g) or null/undefined when unknown. */
  servingG?: number | null;
  /** The user's own food wins over a generic one with the same score. */
  own?: boolean;
}

export type LineUnit = "g" | "ml" | "piece" | "slice" | "serving" | "glass" | "tablespoon" | "teaspoon" | "handful";

/** How the grams were obtained: typed weight, the food's piece/serving weight, or a household measure. */
export type LineBasis = "weight" | "piece" | "household" | "unknown";
export type LineConfidence = "high" | "medium" | "low" | "none";

export interface ParsedLineItem {
  /** The item text as typed (trimmed). */
  text: string;
  quantity: number | null;
  unit: LineUnit | null;
  /** The food words left after the quantity and unit were removed. */
  query: string;
  food: { id: string; name: string } | null;
  /** Estimated grams (rounded to 1 g) or null when the amount cannot be derived — the user fills it in. */
  grams: number | null;
  /** Range for portion-based estimates; null for typed weights and unknown amounts. */
  range: { low: number; high: number } | null;
  basis: LineBasis;
  /** high: one clear food; medium: several equally good foods (first taken); low: only part of the words matched; none: no food. */
  confidence: LineConfidence;
}

export interface ParsedMealLine {
  items: ParsedLineItem[];
  /** True when the input was cut at MEAL_LINE_MAX_CHARS or MEAL_LINE_MAX_ITEMS. */
  truncated: boolean;
}

export const MEAL_LINE_MAX_CHARS = 500;
export const MEAL_LINE_MAX_ITEMS = 20;

/** Household measures (g, ≈ 1 g per ml). Rough by nature, so they come with a range. */
export const HOUSEHOLD_GRAMS: Readonly<Record<"glass" | "tablespoon" | "teaspoon" | "handful", number>> = {
  glass: 250,
  tablespoon: 15,
  teaspoon: 5,
  handful: 30,
};
/** Relative spread of portion-based estimates (±). */
export const HOUSEHOLD_RANGE = 0.25;
export const PIECE_RANGE = 0.2;

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

const ENDINGS = ["ami", "ach", "owi", "ego", "ych", "ymi", "ow", "a", "e", "y", "i", "u", "o"];

/** Crude Polish stem: jajko/jajka/jajek → "jajk", kromka/kromki → "kromk", twarogu → "twarog". */
export function stemWord(raw: string): string {
  let w = normalizeText(raw);
  if (w.length <= 3) return w;
  for (const e of ENDINGS) {
    if (w.endsWith(e) && w.length - e.length >= 3) {
      w = w.slice(0, -e.length);
      break;
    }
  }
  if (w.endsWith("ek") && w.length > 4) w = `${w.slice(0, -2)}k`;
  return w;
}

const tokens = (s: string): string[] => normalizeText(s).split(/[^a-z0-9]+/).filter(Boolean);

const STOP = new Set(["z", "ze", "w", "na", "do", "i", "oraz", "ok", "okolo", "x", "of", "a"]);

const WORD_NUMBERS: Readonly<Record<string, number>> = {
  pol: 0.5, polowa: 0.5, cwierc: 0.25, poltora: 1.5, jeden: 1, jedna: 1, jedno: 1,
  dwa: 2, dwie: 2, trzy: 3, cztery: 4, piec: 5, szesc: 6, siedem: 7, osiem: 8, dziewiec: 9, dziesiec: 10,
};

interface UnitDef {
  unit: LineUnit;
  /** Normalized stems (see `stemWord`) or exact short forms. */
  words: readonly string[];
}
const UNIT_DEFS: readonly UnitDef[] = [
  { unit: "g", words: ["g", "gr", "gram", "gramy", "gramow", "gramie"] },
  { unit: "ml", words: ["ml", "mililitr", "mililitry", "mililitrow"] },
  { unit: "glass", words: ["szklank", "szklanka", "szklanki", "szklanke"] },
  { unit: "tablespoon", words: ["lyzk", "lyzka", "lyzki", "lyzke"] },
  { unit: "teaspoon", words: ["lyzecz", "lyzeczka", "lyzeczki", "lyzeczke"] },
  { unit: "handful", words: ["garsc", "garsci"] },
  { unit: "slice", words: ["kromk", "kromka", "kromki", "kromke", "plaster", "plastry", "plastrow", "plasterek"] },
  { unit: "serving", words: ["porcj", "porcja", "porcje", "porcji"] },
  { unit: "piece", words: ["szt", "sztuk", "sztuka", "sztuki", "sztuke"] },
];
const unitOf = (token: string): LineUnit | null => {
  const t = normalizeText(token).replace(/\.$/, "");
  for (const d of UNIT_DEFS) if (d.words.includes(t)) return d.unit;
  return null;
};

interface Quantity {
  value: number;
  /** Unit glued to the number ("200g") or null. */
  unit: LineUnit | "kg" | "l" | "dag" | null;
}

function parseQuantity(token: string): Quantity | null {
  const t = normalizeText(token).replace(/^x(?=\d)/, "").replace(/x$/, "");
  const word = WORD_NUMBERS[t];
  if (word !== undefined) return { value: word, unit: null };
  const m = /^(\d+(?:[.,]\d+)?)(?:\/(\d+))?(g|kg|dag|ml|l)?$/.exec(t);
  if (!m) return null;
  let value = Number((m[1] ?? "").replace(",", "."));
  if (m[2] !== undefined) {
    const den = Number(m[2]);
    if (den === 0) return null;
    value /= den;
  }
  if (!Number.isFinite(value)) return null;
  const u = m[3];
  return { value, unit: (u as Quantity["unit"]) ?? null };
}

/** Splits a line into item texts on comma, semicolon, "+", newline and the words "i" / "oraz". */
export function splitMealLine(line: string): string[] {
  return line
    .split(/(?<!\d),|,(?!\d)|[;+\n]|\s(?:i|oraz)\s/iu)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

interface Index {
  food: LineFood;
  stems: Set<string>;
  /** Stemmed full names and aliases: a query equal to one of them is an exact match. */
  phrases: Set<string>;
  order: number;
}

function buildIndex(foods: readonly LineFood[]): Index[] {
  return foods.map((food, order) => {
    const stems = new Set<string>();
    const phrases = new Set<string>();
    for (const phrase of [food.name, ...(food.aliases ?? [])]) {
      const stemmed = tokens(phrase).map(stemWord);
      for (const t of stemmed) stems.add(t);
      phrases.add(stemmed.join(" "));
    }
    return { food, stems, phrases, order };
  });
}

function matchFood(query: string, index: readonly Index[]): { food: LineFood; confidence: LineConfidence } | null {
  const q = tokens(query).filter((t) => !STOP.has(t)).map(stemWord);
  if (q.length === 0) return null;
  let best: Index[] = [];
  let bestScore = 0;
  for (const idx of index) {
    const hits = q.filter((s) => idx.stems.has(s)).length;
    if (hits === 0) continue;
    const score = hits / q.length;
    if (score > bestScore + 1e-9) {
      bestScore = score;
      best = [idx];
    } else if (Math.abs(score - bestScore) <= 1e-9) best.push(idx);
  }
  if (best.length === 0) return null;
  // Own foods first, then an exact name/alias match, then the order of the list (generic list puts the plain food first).
  const exactKey = q.join(" ");
  const exact = (x: Index): number => Number(x.phrases.has(exactKey));
  best.sort((a, b) => Number(b.food.own ?? false) - Number(a.food.own ?? false) || exact(b) - exact(a) || a.order - b.order);
  const top = best[0];
  if (!top) return null;
  const confidence: LineConfidence = bestScore < 1 ? "low" : best.length === 1 ? "high" : "medium";
  return { food: top.food, confidence };
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

interface Amount {
  quantity: number | null;
  unit: LineUnit | null;
  typedWeightG: number | null;
  /** Index of the first word after the amount. */
  next: number;
}

/** Reads "<number>[unit]" starting at `start`; returns quantity null when there is no number. */
function readAmount(words: readonly string[], start: number): Amount {
  let i = start;
  let quantity: number | null = null;
  let glued: Quantity["unit"] = null;
  const q0 = words[i] !== undefined ? parseQuantity(words[i] as string) : null;
  if (q0) {
    quantity = q0.value;
    glued = q0.unit;
    i++;
  }
  let unit: LineUnit | null = null;
  let typedWeightG: number | null = null;
  if (glued === "g" || glued === "ml") unit = glued;
  else if (glued === "kg" || glued === "l") {
    unit = glued === "kg" ? "g" : "ml";
    typedWeightG = (quantity ?? 0) * 1000;
  } else if (glued === "dag") {
    unit = "g";
    typedWeightG = (quantity ?? 0) * 10;
  } else if (i < words.length) {
    const next = (words[i] as string).toLowerCase();
    const kind = /^(kg|kilogram\w*)$/u.test(next) ? "kg" : /^dag$|^dekagram\w*$/u.test(next) ? "dag" : /^(l|litr\w*)$/u.test(next) ? "l" : null;
    if (kind && quantity !== null) {
      unit = kind === "l" ? "ml" : "g";
      typedWeightG = quantity * (kind === "kg" ? 1000 : kind === "dag" ? 10 : 1000);
      i++;
    } else {
      const u = unitOf(next);
      if (u && (quantity !== null || u !== "g")) {
        unit = u;
        i++;
      }
    }
  }
  return { quantity, unit, typedWeightG, next: i };
}

const isTimes = (w: string): boolean => w.toLowerCase() === "x" || w === "×";

function parseItem(text: string, index: readonly Index[]): ParsedLineItem {
  let words = text.split(/\s+/).filter(Boolean);
  let i = 0;
  while (i < words.length && STOP.has(normalizeText(words[i] ?? "").replace(/\.$/, ""))) i++;
  let amount = readAmount(words, i);
  if (amount.next > i) i = amount.next;
  else {
    // No leading amount: accept a trailing "<number> [unit]" ("ryż 200 g", "chleb 2 kromki", "jajka 3", "jajko x2").
    for (const k of [2, 1]) {
      if (words.length - k <= i) continue;
      const tail = words.slice(words.length - k);
      const r = readAmount(tail, 0);
      if (r.quantity !== null && r.next === tail.length) {
        amount = { ...r, next: i };
        words = words.slice(0, words.length - k);
        break;
      }
    }
  }
  const { quantity, unit, typedWeightG } = amount;
  const foodWords = words.slice(i).filter((w) => !isTimes(w));
  const query = foodWords.join(" ").trim();
  const match = matchFood(query, index);
  const food = match?.food ?? null;

  let grams: number | null = null;
  let basis: LineBasis = "unknown";
  if (typedWeightG !== null) {
    grams = typedWeightG;
    basis = "weight";
  } else if (unit === "g" || unit === "ml") {
    if (quantity !== null) {
      grams = quantity;
      basis = "weight";
    }
  } else if (unit === "glass" || unit === "tablespoon" || unit === "teaspoon" || unit === "handful") {
    grams = (quantity ?? 1) * HOUSEHOLD_GRAMS[unit];
    basis = "household";
  } else if (food) {
    const n = quantity ?? 1;
    const size =
      unit === "serving" ? food.servingG ?? null : (food.pieceG ?? null) ?? (unit === null ? food.servingG ?? null : null);
    if (size && size > 0) {
      grams = n * size;
      basis = "piece";
    }
  }
  if (grams !== null && (!Number.isFinite(grams) || grams <= 0)) {
    grams = null;
    basis = "unknown";
  }
  const spread = basis === "household" ? HOUSEHOLD_RANGE : basis === "piece" ? PIECE_RANGE : 0;
  const range = grams !== null && spread > 0 ? { low: round1(grams * (1 - spread)), high: round1(grams * (1 + spread)) } : null;
  return {
    text,
    quantity,
    unit,
    query,
    food: food ? { id: food.id, name: food.name } : null,
    grams: grams === null ? null : round1(grams),
    range,
    basis,
    confidence: match?.confidence ?? "none",
  };
}

const DISH_CODES: ReadonlySet<string> = new Set(DISH_FOODS.map((f) => f.code));

/**
 * Generic foods and Polish dishes in the parser's shape (id = food or dish code). A dish's weight is one serving
 * (`servingG`), so "bigos" or "2 porcje bigosu" count servings; a generic food's weight is one piece.
 */
export function genericLineFoods(): LineFood[] {
  return SEARCHABLE_FOODS.map((f) =>
    DISH_CODES.has(f.code)
      ? { id: f.code, name: f.name, aliases: f.aliases, servingG: f.pieceG }
      : { id: f.code, name: f.name, aliases: f.aliases, pieceG: f.pieceG },
  );
}

/**
 * Parses one free-text line. Pass the user's own foods first (with `own: true`) and then `genericLineFoods()`.
 * Never throws; empty or whitespace-only input gives no items.
 */
export function parseMealLine(line: string, foods: readonly LineFood[]): ParsedMealLine {
  let truncated = false;
  let input = line;
  if (input.length > MEAL_LINE_MAX_CHARS) {
    input = input.slice(0, MEAL_LINE_MAX_CHARS);
    truncated = true;
  }
  let parts = splitMealLine(input);
  if (parts.length > MEAL_LINE_MAX_ITEMS) {
    parts = parts.slice(0, MEAL_LINE_MAX_ITEMS);
    truncated = true;
  }
  const index = buildIndex(foods);
  return { items: parts.map((p) => parseItem(p, index)), truncated };
}
