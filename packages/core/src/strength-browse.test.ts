import { describe, expect, it } from "vitest";
import {
  BROWSE_EQUIPMENT,
  BROWSE_MUSCLES,
  NO_EXERCISE_FILTER,
  exerciseFilterQuery,
  filterExercises,
  readExerciseFilter,
  type ExerciseFilter,
} from "./strength-browse";
import { STRENGTH_CATEGORIES, STRENGTH_EXERCISES } from "./strength-catalog";

const filter = (patch: Partial<ExerciseFilter>): ExerciseFilter => ({ ...NO_EXERCISE_FILTER, ...patch });
const keys = (patch: Partial<ExerciseFilter>) => filterExercises(filter(patch)).map((e) => e.key);
const all = STRENGTH_EXERCISES.map((e) => e.key);

describe("filterExercises", () => {
  it("shows the whole catalogue, common exercises first, when nothing is set", () => {
    expect(keys({})).toEqual(all);
    expect(keys({ query: "   " })).toEqual(all);
  });

  it("reaches every exercise by category and by equipment, and by body part except mobility work", () => {
    const reached = (lists: string[][]) => new Set(lists.flat());
    expect(reached(STRENGTH_CATEGORIES.map((category) => keys({ category }))).size).toBe(all.length);
    expect(reached(BROWSE_EQUIPMENT.map((equipment) => keys({ equipment }))).size).toBe(all.length);
    const byMuscle = reached(BROWSE_MUSCLES.map((muscle) => keys({ muscle })));
    expect(all.filter((k) => !byMuscle.has(k))).toEqual(keys({ category: "mobility" }));
  });

  it("offers no filter value that finds nothing", () => {
    for (const muscle of BROWSE_MUSCLES) expect(keys({ muscle }).length, muscle).toBeGreaterThan(0);
    for (const equipment of BROWSE_EQUIPMENT) expect(keys({ equipment }).length, equipment).toBeGreaterThan(0);
  });

  it("finds every exercise by its own Polish and English name", () => {
    for (const e of STRENGTH_EXERCISES) {
      expect(keys({ query: e.namePl }), e.namePl).toContain(e.key);
      expect(keys({ query: e.nameEn }), e.nameEn).toContain(e.key);
    }
  });

  it("combines search and every filter", () => {
    const found = filterExercises(filter({ query: "wykrok", muscle: "legs", equipment: "bodyweight", category: "strength" }));
    expect(found.map((e) => e.key)).toContain("reverse-lunge");
    for (const e of found) {
      expect(e).toMatchObject({ muscle: "legs", category: "strength" });
      expect(e.equipment).toContain("bodyweight");
    }
    expect(found.length).toBeLessThan(keys({ query: "wykrok" }).length);
    expect(keys({ query: "wykrok", muscle: "chest" })).toEqual([]);
  });

  it("understands coach abbreviations and Polish endings, best match first", () => {
    expect(keys({ query: "RDL" })[0]).toBe("romanian-deadlift");
    expect(keys({ query: "SL RDL" })[0]).toBe("single-leg-rdl");
    expect(keys({ query: "back sq" })[0]).toBe("back-squat");
    expect(keys({ query: "rozciąganie łydka" })[0]).toMatch(/calf-stretch/);
  });

  it("lists as 'no equipment' nothing that needs a bar, a box or a machine", () => {
    const names = filterExercises(filter({ equipment: "bodyweight" })).map((e) => e.namePl);
    expect(names.filter((n) => /drążk|poręcz|skrzyni|w zwisie|ławce|australijskie|maszyni/i.test(n))).toEqual([]);
    expect(names).toContain("Pompki");
  });
});

describe("exercise filter in the URL", () => {
  const read = (search: string) => readExerciseFilter(new URLSearchParams(search));

  it("survives a round trip", () => {
    const set = filter({ query: "łydka & guma", muscle: "calves", equipment: "band", category: "strength" });
    expect(read(exerciseFilterQuery(set))).toEqual(set);
    expect(exerciseFilterQuery(NO_EXERCISE_FILTER)).toBe("");
    expect(read("")).toEqual(NO_EXERCISE_FILTER);
  });

  it("ignores unknown values and trims the text", () => {
    expect(read("?partia=mobility&sprzet=rocket&rodzaj=&szukaj=%20rdl%20")).toEqual(filter({ query: "rdl" }));
    expect(read(`?szukaj=${"a".repeat(500)}`).query).toHaveLength(80);
  });
});
