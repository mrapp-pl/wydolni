// Exercise browser (web: /app/silownia/cwiczenia): search and filters over the exercise catalogue, and the same
// filters as a URL query. Not re-exported from the package index (it brings the whole catalogue): import from
// "@wydolni/core/strength-browse".
import {
  STRENGTH_CATEGORIES,
  STRENGTH_EXERCISES,
  suggestExercises,
  type StrengthCategory,
  type StrengthEquipment,
  type StrengthExercise,
  type StrengthMuscleGroup,
} from "./strength-catalog";

/** A body part to filter by. `mobility` is left out: it names no muscle and marks exactly the mobility category. */
export type BrowseMuscle = Exclude<StrengthMuscleGroup, "mobility">;

/** Body parts in the order the filter lists them (from the legs up). */
export const BROWSE_MUSCLES: readonly BrowseMuscle[] = [
  "legs", "glutes", "posterior_chain", "calves", "core", "back", "chest", "shoulders", "arms", "full_body",
];

/** Equipment in the order the filter lists it; `bodyweight` ("no equipment") first. */
export const BROWSE_EQUIPMENT: readonly StrengthEquipment[] = [
  "bodyweight", "dumbbell", "kettlebell", "barbell", "trap_bar", "landmine", "machine", "cable", "band", "mini_band", "trx",
  "pull_up_bar", "dip_bars", "bench", "box", "fitball", "medicine_ball", "slider", "towel", "hurdle", "other",
];

export interface ExerciseFilter {
  /** As typed: Polish or English name, alias or coach abbreviation. */
  query: string;
  muscle: BrowseMuscle | null;
  equipment: StrengthEquipment | null;
  category: StrengthCategory | null;
}

export const NO_EXERCISE_FILTER: ExerciseFilter = { query: "", muscle: null, equipment: null, category: null };

/** Exercises that pass every set filter: best match first while searching, otherwise in catalogue order (common ones first). */
export function filterExercises(filter: ExerciseFilter): StrengthExercise[] {
  const found = filter.query.trim() === "" ? STRENGTH_EXERCISES : suggestExercises(filter.query, Infinity);
  return found.filter(
    (e) =>
      (filter.muscle === null || e.muscle === filter.muscle) &&
      (filter.equipment === null || e.equipment.includes(filter.equipment)) &&
      (filter.category === null || e.category === filter.category),
  );
}

const PARAM = { query: "szukaj", muscle: "partia", equipment: "sprzet", category: "rodzaj" } as const;
const MAX_QUERY = 80;

const oneOf = <T extends string>(allowed: readonly T[], value: string | null): T | null => allowed.find((v) => v === value) ?? null;

/** The filter written in a URL; unknown or damaged values count as "not set". */
export function readExerciseFilter(params: { get(name: string): string | null }): ExerciseFilter {
  return {
    query: (params.get(PARAM.query) ?? "").trim().slice(0, MAX_QUERY).trim(),
    muscle: oneOf(BROWSE_MUSCLES, params.get(PARAM.muscle)),
    equipment: oneOf(BROWSE_EQUIPMENT, params.get(PARAM.equipment)),
    category: oneOf(STRENGTH_CATEGORIES, params.get(PARAM.category)),
  };
}

/** The filter as a query string with the leading "?"; an empty string when nothing is set. */
export function exerciseFilterQuery(filter: ExerciseFilter): string {
  const params = new URLSearchParams();
  const query = filter.query.trim().slice(0, MAX_QUERY).trim();
  if (query !== "") params.set(PARAM.query, query);
  if (filter.muscle) params.set(PARAM.muscle, filter.muscle);
  if (filter.equipment) params.set(PARAM.equipment, filter.equipment);
  if (filter.category) params.set(PARAM.category, filter.category);
  const text = params.toString();
  return text === "" ? "" : `?${text}`;
}
