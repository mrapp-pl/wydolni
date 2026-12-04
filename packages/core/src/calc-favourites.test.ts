import { describe, expect, it } from "vitest";
import { FAVOURITES_MAX, parseFavourites, toggleFavourite } from "./calc-favourites";

const known = new Set(["pace", "predict", "gels", "carbo", "heat", "wind", "a", "b", "c", "d"]);

describe("calc favourites", () => {
  it("adds to the front and removes on the second toggle", () => {
    expect(toggleFavourite(["pace"], "gels", known)).toEqual(["gels", "pace"]);
    expect(toggleFavourite(["gels", "pace"], "gels", known)).toEqual(["pace"]);
  });
  it("ignores unknown ids and drops unknown stored ones", () => {
    expect(toggleFavourite(["pace", "zzz"], "nope", known)).toEqual(["pace"]);
  });
  it("caps the list and drops the oldest", () => {
    let list: string[] = [];
    for (const id of ["pace", "predict", "gels", "carbo", "heat", "wind", "a", "b", "c"]) list = toggleFavourite(list, id, known);
    expect(list).toHaveLength(FAVOURITES_MAX);
    expect(list[0]).toBe("c");
    expect(list).not.toContain("pace");
  });
  it("parses broken storage safely", () => {
    expect(parseFavourites(null, known)).toEqual([]);
    expect(parseFavourites("not json", known)).toEqual([]);
    expect(parseFavourites('{"a":1}', known)).toEqual([]);
    expect(parseFavourites('["pace","pace","zzz",5,"gels"]', known)).toEqual(["pace", "gels"]);
  });
});
