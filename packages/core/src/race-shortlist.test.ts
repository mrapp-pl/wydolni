import { describe, expect, it } from "vitest";
import type { CatalogRace } from "./race-catalog";
import { SHORTLIST_FILE_MAX_CHARS, SHORTLIST_MAX, parseShortlist, serializeShortlist, shortlistFromFile, shortlistToFile, shortlistedRaces, toggleShortlist } from "./race-shortlist";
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

describe("shortlist backup file", () => {
  it("round-trips ids and merges duplicates", () => {
    const file = shortlistToFile(["a-1", "b-2"]);
    expect(shortlistFromFile(file, [])).toEqual({ ok: true, ids: ["a-1", "b-2"], added: 2 });
    expect(shortlistFromFile(file, ["b-2", "c-3"])).toEqual({ ok: true, ids: ["b-2", "c-3", "a-1"], added: 1 });
  });

  it("contains only the chosen ids", () => {
    const parsed = JSON.parse(shortlistToFile(["a-1", "BAD ID"]));
    expect(parsed).toEqual({ app: "wydolni", kind: "my-races", version: 1, races: ["a-1"] });
  });

  it("rejects malformed, foreign, oversized and empty files", () => {
    expect(shortlistFromFile("{nope", [])).toEqual({ ok: false, reason: "invalid" });
    expect(shortlistFromFile("[]", [])).toEqual({ ok: false, reason: "invalid" });
    expect(shortlistFromFile(JSON.stringify({ app: "x", kind: "my-races", version: 1, races: ["a"] }), [])).toEqual({ ok: false, reason: "invalid" });
    expect(shortlistFromFile(JSON.stringify({ app: "wydolni", kind: "my-races", version: 2, races: ["a"] }), [])).toEqual({ ok: false, reason: "invalid" });
    expect(shortlistFromFile("x".repeat(SHORTLIST_FILE_MAX_CHARS + 1), [])).toEqual({ ok: false, reason: "too-large" });
    expect(shortlistFromFile(shortlistToFile([]), [])).toEqual({ ok: false, reason: "empty" });
  });

  it("caps the merged list at SHORTLIST_MAX", () => {
    const current = Array.from({ length: SHORTLIST_MAX - 1 }, (_, i) => `r-${i}`);
    const res = shortlistFromFile(shortlistToFile(["n-1", "n-2"]), current);
    expect(res).toMatchObject({ ok: true, added: 1 });
    if (res.ok) expect(res.ids).toHaveLength(SHORTLIST_MAX);
  });
});
