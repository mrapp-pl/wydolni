import { describe, expect, it } from "vitest";
import type { CatalogRace } from "./race-catalog";
import { raceSearchEntries } from "./race-search";
import { searchEntries } from "./site-search";

describe("raceSearchEntries", () => {
  const race = (id: string, city: string, date: string): CatalogRace => ({
    id,
    name: `Półmaraton ${city}`,
    city,
    date,
    distancesKm: [21.0975, 10],
    sourceUrl: "https://example.org",
    checkedAt: "2026-12-01",
  });
  const races = [race("a-2026", "Łódź", "2026-10-01"), race("b-2027", "Łódź", "2027-03-14"), race("c-2027", "Gdynia", "2027-04-01")];

  it("skips past races and links to the race page", () => {
    const entries = raceSearchEntries(races, "2026-12-04");
    expect(entries.map((e) => e.href)).toEqual(["/starty/b-2027", "/starty/c-2027"]);
    expect(entries.every((e) => e.kind === "race")).toBe(true);
  });

  it("is found by city regardless of diacritics", () => {
    const entries = raceSearchEntries(races, "2026-12-04");
    expect(searchEntries(entries, "lodz").map((e) => e.href)).toEqual(["/starty/b-2027"]);
    expect(searchEntries(entries, "polmaraton gdynia")).toHaveLength(1);
  });
});
