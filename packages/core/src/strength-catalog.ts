// Strength exercise catalog (plan: docs/plans/strength-training.md §6, issue #1998).
// Not re-exported from the package index (~450 entries would weigh on every page): import from "@wydolni/core/strength-catalog".
// A static list of strength, core, mobility, plyometric and drill exercises (data: ./strength-exercises) with Polish
// names, English names and aliases the way coaches write them in spreadsheets. It only powers suggestions: free text stays allowed everywhere, and a
// prescription keeps the coach's own wording (`catalogKey` is optional).
import { searchForm } from "./search-text";
import { STRENGTH_EXERCISES } from "./strength-exercises";

export type StrengthEquipment =
  | "barbell"
  | "dumbbell"
  | "kettlebell"
  | "machine"
  | "cable"
  | "band"
  | "bodyweight"
  | "trx"
  | "fitball"
  | "box"
  | "bench"
  | "landmine"
  | "medicine_ball"
  | "slider"
  | "pull_up_bar"
  | "dip_bars"
  | "mini_band"
  | "towel"
  | "hurdle"
  | "trap_bar"
  | "other";

export type StrengthMuscleGroup =
  | "legs"
  | "glutes"
  | "posterior_chain"
  | "calves"
  | "chest"
  | "back"
  | "shoulders"
  | "arms"
  | "core"
  | "full_body"
  | "mobility";

/** What the exercise is for — the coach's own grouping (spreadsheet tabs: mobility, activation, landings…). */
export type StrengthCategory =
  | "strength"
  | "core"
  | "plyometrics"
  | "mobility"
  | "activation"
  | "drill"
  | "conditioning";

export const STRENGTH_CATEGORIES: readonly StrengthCategory[] = [
  "strength",
  "core",
  "plyometrics",
  "mobility",
  "activation",
  "drill",
  "conditioning",
];

export interface StrengthExercise {
  /** Stable key, never renamed (stored in `strength_prescriptions.catalog_key`). */
  key: string;
  namePl: string;
  nameEn: string;
  /** Other names coaches use: abbreviations, English or Polish variants. */
  aliases: readonly string[];
  /** Done one side at a time (reps written as `8+8`). */
  unilateral: boolean;
  /** What it is done with; `bodyweight` = it can be done with no equipment (so not for a bar, a box or a machine). */
  equipment: readonly StrengthEquipment[];
  muscle: StrengthMuscleGroup;
  category: StrengthCategory;
  /** How to do it, one step per entry. No exercise has it yet; a screen shows a heading only when this is present. */
  instructions?: readonly string[];
}

export { STRENGTH_EXERCISES };

const BY_KEY = new Map(STRENGTH_EXERCISES.map((e) => [e.key, e]));

/** Catalog entry by key (null for unknown keys — free-text exercises have no key). */
export function exerciseByKey(key: string | null | undefined): StrengthExercise | null {
  if (!key) return null;
  return BY_KEY.get(key) ?? null;
}

export { searchForm };

/**
 * Polish inflection, cheaply: a final vowel of a word of 5+ letters is optional when filtering, so "łydka" finds
 * "rozciąganie łydki" and "pompka" finds "pompki". Ranking still uses the full query.
 */
export function stem(word: string): string {
  return word.length >= 5 && /[aeiouy]$/.test(word) ? word.slice(0, -1) : word;
}

interface Indexed {
  exercise: StrengthExercise;
  names: string[]; // normalised: Polish name first, then English name, then aliases
}

const INDEX: Indexed[] = STRENGTH_EXERCISES.map((exercise) => ({
  exercise,
  names: [exercise.namePl, exercise.nameEn, ...exercise.aliases].map(searchForm),
}));

/**
 * Suggestions for the exercise field (see `searchForm` and `stem`). Ranking: exact name or alias, then a name
 * starting with the query, then a word starting with the query, then a substring. Every query word must match.
 */
export function suggestExercises(query: string, limit = 8): StrengthExercise[] {
  const q = searchForm(query);
  if (q.length === 0 || limit <= 0) return [];
  const words = q.split(" ").map(stem);
  const scored: Array<{ exercise: StrengthExercise; score: number; order: number }> = [];
  INDEX.forEach(({ exercise, names }, order) => {
    let best = 0;
    for (const name of names) {
      if (!words.every((w) => name.includes(w))) continue;
      let score = 1;
      if (name === q) score = 4;
      else if (name.startsWith(q)) score = 3;
      else if (name.split(/[\s(),/-]+/).some((part) => part.startsWith(words[0] ?? q))) score = 2;
      if (score > best) best = score;
    }
    if (best > 0) scored.push({ exercise, score: best, order });
  });
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  return scored.slice(0, limit).map((s) => s.exercise);
}

/** The catalog entry whose name or alias equals the text exactly (after normalisation), for linking free text. */
export function matchExercise(text: string): StrengthExercise | null {
  const q = searchForm(text);
  if (q.length === 0) return null;
  return INDEX.find(({ names }) => names.includes(q))?.exercise ?? null;
}
