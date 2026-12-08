import { describe, expect, it } from "vitest";
import { filterRaceIds, raceFilterHaystack } from "./race-filter";

describe("filterRaceIds", () => {
  const r = (id: string, name: string, city: string, distancesKm: number[]) => ({ id, name, city, distancesKm });
  const list = [
    r("a", "Półmaraton Łódzki", "Łódź", [21.0975, 10]),
    r("b", "Bieg Gdyński", "Gdynia", [5]),
    r("c", "Maraton Warszawski", "Warszawa", [42.195]),
    r("d", "Ultra Gór", "Karpacz", [50]),
  ];

  it("returns every id for an empty filter", () => {
    expect(filterRaceIds(list, "  ", null)).toEqual(["a", "b", "c", "d"]);
  });

  it("matches name or city regardless of diacritics, every word", () => {
    expect(filterRaceIds(list, "lodz", null)).toEqual(["a"]);
    expect(filterRaceIds(list, "POLMARATON lodzki", null)).toEqual(["a"]);
    expect(filterRaceIds(list, "maraton gdynia", null)).toEqual([]);
  });

  it("filters by distance chip using any of the race distances", () => {
    expect(filterRaceIds(list, "", 10)).toEqual(["a"]);
    expect(filterRaceIds(list, "", 21)).toEqual(["a"]);
    expect(filterRaceIds(list, "", 5)).toEqual(["b"]);
    expect(filterRaceIds(list, "", 42)).toEqual(["c"]);
  });

  it("combines text and distance", () => {
    expect(filterRaceIds(list, "lodz", 5)).toEqual([]);
    expect(filterRaceIds(list, "lodz", 21)).toEqual(["a"]);
  });
});

describe("raceFilterHaystack", () => {
  it("joins name and city, lowercased and without diacritics", () => {
    expect(raceFilterHaystack({ name: "Półmaraton Łódzki", city: "Łódź" })).toBe("polmaraton lodzki lodz");
  });
});
