import { describe, expect, it } from "vitest";
import { normalizeSearchText } from "./search-text";
import { STRENGTH_EXERCISES, exerciseByKey, matchExercise, suggestExercises } from "./strength-catalog";

describe("strength catalog data", () => {
  it("has about 60+ exercises with unique, stable keys", () => {
    expect(STRENGTH_EXERCISES.length).toBeGreaterThanOrEqual(60);
    const keys = STRENGTH_EXERCISES.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(key).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("every entry has names and equipment", () => {
    for (const e of STRENGTH_EXERCISES) {
      expect(e.namePl.trim()).not.toBe("");
      expect(e.nameEn.trim()).not.toBe("");
      expect(e.equipment.length).toBeGreaterThan(0);
    }
  });

  it("no two exercises share the same normalised name or alias", () => {
    const seen = new Map<string, string>();
    for (const e of STRENGTH_EXERCISES) {
      for (const name of new Set([e.namePl, e.nameEn, ...e.aliases].map(normalizeSearchText))) {
        expect(seen.get(name), `"${name}" in ${e.key} and ${seen.get(name)}`).toBeUndefined();
        seen.set(name, e.key);
      }
    }
  });

  it("covers the exercises from a typical coach spreadsheet (plan §1)", () => {
    for (const text of ["leg press jednonóż", "hip thrust", "pallof press", "spacer farmera", "clamshells", "deska"]) {
      expect(matchExercise(text), text).not.toBeNull();
    }
    expect(matchExercise("leg press jednonóż")?.unilateral).toBe(true);
    expect(matchExercise("pallof press")?.unilateral).toBe(true);
  });
});

describe("exerciseByKey", () => {
  it("finds known keys and returns null otherwise", () => {
    expect(exerciseByKey("romanian-deadlift")?.namePl).toBe("Rumuński martwy ciąg");
    expect(exerciseByKey("nope")).toBeNull();
    expect(exerciseByKey(null)).toBeNull();
    expect(exerciseByKey("")).toBeNull();
  });
});

describe("suggestExercises", () => {
  it("is diacritics- and case-insensitive", () => {
    expect(suggestExercises("RUMUNSKI")[0]?.key).toBe("romanian-deadlift");
    expect(suggestExercises("wyciskanie")[0]?.key).toMatch(/press/);
    expect(suggestExercises("łydki").map((e) => e.key)).toContain("standing-calf-raise");
  });

  it("finds abbreviations and English names", () => {
    expect(suggestExercises("rdl")[0]?.key).toBe("romanian-deadlift");
    expect(suggestExercises("ohp")[0]?.key).toBe("overhead-press");
    expect(suggestExercises("farmer")[0]?.key).toBe("farmers-walk");
  });

  it("ranks an exact alias before partial matches", () => {
    const keys = suggestExercises("przysiad").map((e) => e.key);
    expect(keys[0]).toBe("back-squat");
    expect(keys).toContain("bulgarian-split-squat");
  });

  it("requires every query word to match", () => {
    const keys = suggestExercises("martwy jednonóż").map((e) => e.key);
    expect(keys).toEqual(["single-leg-rdl"]);
  });

  it("respects the limit and empty queries", () => {
    expect(suggestExercises("a", 3)).toHaveLength(3);
    expect(suggestExercises("   ")).toEqual([]);
    expect(suggestExercises("przysiad", 0)).toEqual([]);
    expect(suggestExercises("xyzxyz")).toEqual([]);
  });
});

describe("matchExercise", () => {
  it("links only exact names or aliases", () => {
    expect(matchExercise("  RDL ")?.key).toBe("romanian-deadlift");
    expect(matchExercise("rumuński")?.key).toBe("romanian-deadlift");
    expect(matchExercise("rumuń")).toBeNull();
    expect(matchExercise("")).toBeNull();
  });
});
