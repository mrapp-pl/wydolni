import { describe, expect, it } from "vitest";
import { RECENT_MAX, parseRecent, pushRecent } from "./recent";

const known = new Set(["pace", "predict", "gels", "carbo", "heat", "wind"]);

describe("recent calculators", () => {
  it("moves the used one to the front without duplicates and caps the list", () => {
    expect(pushRecent(["predict", "pace"], "pace", known)).toEqual(["pace", "predict"]);
    expect(pushRecent(["a", "pace", "predict", "gels", "carbo"], "heat", new Set([...known, "a"])).length).toBe(RECENT_MAX);
  });
  it("ignores unknown ids and broken storage", () => {
    expect(pushRecent(["pace"], "nope", known)).toEqual(["pace"]);
    expect(parseRecent("not json", known)).toEqual([]);
    expect(parseRecent('{"a":1}', known)).toEqual([]);
    expect(parseRecent('["pace","zzz",5]', known)).toEqual(["pace"]);
    expect(parseRecent(null, known)).toEqual([]);
  });
});
