import { describe, expect, it } from "vitest";
import { settingsDeficitToKeep, settingsFormDraft, type StoredNutritionSettings } from "./nutrition-settings-form";

const stored: StoredNutritionSettings = { sex: "female", birth_year: 1990, height_cm: 168, weight_kg: 58.5, deficit_per_day: 250, water_ml_per_kg: 35 };

describe("nutrition settings form", () => {
  it("starts empty on first setup", () => {
    expect(settingsFormDraft(null)).toEqual({ sex: null, birth: "", height: "", weight: "", water: "" });
    expect(settingsFormDraft(undefined).sex).toBeNull();
  });

  it("pre-fills the stored values when editing", () => {
    expect(settingsFormDraft(stored)).toEqual({ sex: "female", birth: "1990", height: "168", weight: "58.5", water: "35" });
  });

  it("leaves the water field empty when none is stored", () => {
    expect(settingsFormDraft({ ...stored, water_ml_per_kg: null }).water).toBe("");
    expect(settingsFormDraft({ ...stored, water_ml_per_kg: undefined }).water).toBe("");
  });

  it("leaves the weight field empty when none is stored", () => {
    expect(settingsFormDraft({ ...stored, weight_kg: null }).weight).toBe("");
  });

  it("keeps the deficit set elsewhere, and uses 0 for a first setup", () => {
    expect(settingsDeficitToKeep(stored)).toBe(250);
    expect(settingsDeficitToKeep(null)).toBe(0);
  });
});
