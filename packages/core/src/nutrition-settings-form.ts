/** Edit form for the nutrition settings: initial field text and the row to save (keeps the stored deficit). */

export type StoredNutritionSettings = {
  sex: "male" | "female";
  birth_year: number;
  height_cm: number;
  weight_kg: number | null;
  deficit_per_day: number;
  water_ml_per_kg?: number | null;
};

export type SettingsFormDraft = { sex: "male" | "female" | null; birth: string; height: string; weight: string; water: string };

/** Field text for the form: empty for a first setup, the stored values (as text) when editing. */
export function settingsFormDraft(existing: StoredNutritionSettings | null | undefined): SettingsFormDraft {
  if (!existing) return { sex: null, birth: "", height: "", weight: "", water: "" };
  return {
    sex: existing.sex,
    birth: String(existing.birth_year),
    height: String(existing.height_cm),
    weight: existing.weight_kg == null ? "" : String(existing.weight_kg),
    water: existing.water_ml_per_kg == null ? "" : String(existing.water_ml_per_kg),
  };
}

/** The deficit is not on the phone form (set by the goal or on the web), so an edit must not reset it. */
export function settingsDeficitToKeep(existing: StoredNutritionSettings | null | undefined): number {
  return existing?.deficit_per_day ?? 0;
}
