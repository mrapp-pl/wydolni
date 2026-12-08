// Own-food form: one place for the field ranges and the form → food mapping, shared by web and phone.
// All values are per 100 g unless noted; the user types Polish decimals ("21,5") or dots.

export const OWN_FOOD_RANGES = {
  kcal: { min: 0, max: 900 },
  protein: { min: 0, max: 100 },
  carbs: { min: 0, max: 100 },
  fat: { min: 0, max: 100 },
  serving: { min: 1, max: 2000 },
  piece: { min: 1, max: 2000 },
  gi: { min: 0, max: 110 },
} as const;

export type OwnFoodField = "name" | keyof typeof OWN_FOOD_RANGES;

export interface OwnFoodForm {
  name: string;
  brand?: string;
  kcal: string;
  protein?: string;
  carbs?: string;
  fat?: string;
  serving?: string;
  piece?: string;
  gi?: string;
}

export interface OwnFoodValues {
  name: string;
  brand: string | null;
  kcal_per_100g: number;
  protein_g_per_100g: number | null;
  carbs_g_per_100g: number | null;
  fat_g_per_100g: number | null;
  serving_g: number | null;
  piece_g: number | null;
  glycemic_index: number | null;
}

export type OwnFoodError = "required" | "number" | "range";
export type OwnFoodResult = { ok: true; values: OwnFoodValues } | { ok: false; errors: Partial<Record<OwnFoodField, OwnFoodError>> };

/** Empty → null (no error); not a plain non-negative number → "number"; outside the range → "range". */
function readField(text: string | undefined, min: number, max: number): { value: number | null; error: OwnFoodError | null } {
  const s = (text ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (s === "") return { value: null, error: null };
  if (!/^\d+(\.\d+)?$/.test(s)) return { value: null, error: "number" };
  const n = Number(s);
  if (!Number.isFinite(n) || n < min || n > max) return { value: null, error: "range" };
  return { value: n, error: null };
}

/** Validates the form and maps it to the values stored for an own food. Calories and the name are required. */
export function ownFoodFromForm(form: OwnFoodForm): OwnFoodResult {
  const errors: Partial<Record<OwnFoodField, OwnFoodError>> = {};
  const name = form.name.trim();
  if (!name) errors.name = "required";

  const read = (key: keyof typeof OWN_FOOD_RANGES, text: string | undefined) => {
    const r = readField(text, OWN_FOOD_RANGES[key].min, OWN_FOOD_RANGES[key].max);
    if (r.error) errors[key] = r.error;
    return r.value;
  };
  const kcal = read("kcal", form.kcal);
  if (kcal === null && !errors.kcal) errors.kcal = "required";
  const protein = read("protein", form.protein);
  const carbs = read("carbs", form.carbs);
  const fat = read("fat", form.fat);
  const serving = read("serving", form.serving);
  const piece = read("piece", form.piece);
  const gi = read("gi", form.gi);

  if (Object.keys(errors).length > 0 || kcal === null) return { ok: false, errors };
  return {
    ok: true,
    values: {
      name,
      brand: form.brand?.trim() || null,
      kcal_per_100g: kcal,
      protein_g_per_100g: protein,
      carbs_g_per_100g: carbs,
      fat_g_per_100g: fat,
      serving_g: serving,
      piece_g: piece,
      glycemic_index: gi === null ? null : Math.round(gi),
    },
  };
}
