import { describe, expect, it } from "vitest";
import type { CatalogRace } from "./race-catalog";
import { SHORTLIST_MAX, parseShortlist, serializeShortlist, shortlistedRaces, toggleShortlist } from "./race-shortlist";
import { racesToIcs } from "./race-ics";

const race = (id: string, date: string): CatalogRace => ({ id, name: id, city: "Łódź", date, distancesKm: [10], sourceUrl: "https://x.example/", checkedAt: "2027-01-01" });

describe("parseShortlist", () => {
  it("czyta poprawną listę i odrzuca śmieci", () => {
    expect(parseShortlist('["a-1","b-2","a-1"]')).toEqual(["a-1", "b-2"]);
    expect(parseShortlist('["ok",1,null,"Zły Id","../x",""]')).toEqual(["ok"]);
  });
  it("zły albo pusty zapis → pusta lista", () => {
    expect(parseShortlist(null)).toEqual([]);
    expect(parseShortlist(undefined)).toEqual([]);
    expect(parseShortlist("{")).toEqual([]);
    expect(parseShortlist('{"a":1}')).toEqual([]);
  });
  it("przycina do SHORTLIST_MAX", () => {
    const many = Array.from({ length: SHORTLIST_MAX + 10 }, (_, i) => `s-${i}`);
    expect(parseShortlist(JSON.stringify(many))).toHaveLength(SHORTLIST_MAX);
  });
  it("round trip", () => {
    expect(parseShortlist(serializeShortlist(["a", "b"]))).toEqual(["a", "b"]);
  });
});

describe("toggleShortlist", () => {
  it("dodaje i usuwa", () => {
    expect(toggleShortlist([], "a")).toEqual(["a"]);
    expect(toggleShortlist(["a", "b"], "a")).toEqual(["b"]);
  });
  it("nie zmienia listy przy złym id ani przy pełnej liście", () => {
    expect(toggleShortlist(["a"], "Zły Id")).toEqual(["a"]);
    const full = Array.from({ length: SHORTLIST_MAX }, (_, i) => `s-${i}`);
    expect(toggleShortlist(full, "nowy")).toEqual(full);
    expect(toggleShortlist(full, "s-0")).toHaveLength(SHORTLIST_MAX - 1);
  });
});

describe("shortlistedRaces", () => {
  const catalog = [race("c", "2027-05-01"), race("a", "2027-03-01"), race("b", "2027-03-01")];
  it("zwraca tylko wybrane, wg daty i id; nieznane id pomija", () => {
    expect(shortlistedRaces(catalog, ["c", "b", "a", "nie-ma"]).map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(shortlistedRaces(catalog, [])).toEqual([]);
  });
  it("plik .ics z wybranych zawiera tylko wybrane starty", () => {
    const ics = racesToIcs(shortlistedRaces(catalog, ["a"]), new Date("2027-01-02T10:00:00Z"), { today: "2027-01-02", name: "Moje starty" });
    expect(ics).toContain("UID:start-a");
    expect(ics).not.toContain("start-b");
    expect(ics).not.toContain("start-c");
  });
});
