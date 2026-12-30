import { describe, expect, it } from "vitest";
import { normalizeSearchText } from "./search-text";
import {
  STRENGTH_CATEGORIES,
  STRENGTH_EXERCISES,
  exerciseByKey,
  matchExercise,
  suggestExercises,
} from "./strength-catalog";

describe("strength catalog data", () => {
  it("has 400+ exercises with unique, stable keys", () => {
    expect(STRENGTH_EXERCISES.length).toBeGreaterThanOrEqual(400);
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
      const forms = [e.namePl, e.nameEn, ...e.aliases].map((n) => normalizeSearchText(n.replace(/-/g, " ")));
      for (const name of new Set(forms)) {
        expect(seen.get(name), `"${name}" in ${e.key} and ${seen.get(name)}`).toBeUndefined();
        seen.set(name, e.key);
      }
    }
  });

  it("keeps the keys of the first catalog version", () => {
    for (const key of ["back-squat", "romanian-deadlift", "single-leg-rdl", "nordic-curl", "plank", "cat-cow"]) {
      expect(exerciseByKey(key), key).not.toBeNull();
    }
  });

  it("every category has exercises and every entry has a known category", () => {
    for (const category of STRENGTH_CATEGORIES) {
      expect(STRENGTH_EXERCISES.filter((e) => e.category === category).length, category).toBeGreaterThan(5);
    }
    for (const e of STRENGTH_EXERCISES) expect(STRENGTH_CATEGORIES).toContain(e.category);
  });

  it("marks single-leg and single-arm work as unilateral", () => {
    for (const e of STRENGTH_EXERCISES) {
      if (/\b(SL|SA|single[- ]leg|single[- ]arm)\b/i.test(e.nameEn)) expect(e.unilateral, e.key).toBe(true);
    }
  });

  it("matches a coach's spreadsheet spelling and abbreviations", () => {
    const cases: Array<[string, string]> = [
      ["Back SQ", "back-squat"],
      ["Bulgarian SQ", "bulgarian-split-squat"],
      ["SL RDL", "single-leg-rdl"],
      ["BB Military", "overhead-press"],
      ["Shell", "clamshell"],
      ["WGS", "worlds-greatest-stretch"],
      ["90/90", "ninety-ninety"],
      ["Copenhagen Side Plank", "copenhagen-plank"],
      ["Nordic Curl", "nordic-curl"],
      ["SA Farmer Walk", "suitcase-carry"],
      ["Couch Stretch", "couch-stretch"],
      ["Pallof Press Rot", "pallof-press-rot"],
    ];
    for (const [text, key] of cases) expect(matchExercise(text)?.key, text).toBe(key);
    // Common typos in coach spreadsheets are aliases too.
    expect(matchExercise("renegate row")?.key).toBe("renegade-row");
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

  it("expands abbreviations and treats hyphens as spaces", () => {
    expect(suggestExercises("single leg romanian").map((e) => e.key)).toContain("single-leg-rdl");
    expect(suggestExercises("single leg")[0]?.key).toMatch(/^single-leg/);
    expect(suggestExercises("push up")[0]?.key).toBe("push-up");
  });

  it("tolerates Polish word endings", () => {
    expect(suggestExercises("łydka").map((e) => e.category)).toContain("mobility");
    expect(suggestExercises("rozciąganie łydka")[0]?.key).toMatch(/calf-stretch/);
    expect(suggestExercises("pompka")[0]?.key).toBe("push-up");
  });

  it("matches from the start of a word, not inside one", () => {
    expect(suggestExercises("rdl", Infinity).map((e) => e.nameEn.toLowerCase()).filter((n) => n.includes("hurdle"))).toEqual([]);
    expect(suggestExercises("rumu")[0]?.key).toBe("romanian-deadlift");
    expect(suggestExercises("goblet").map((e) => e.key)).toContain("goblet-squat");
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
