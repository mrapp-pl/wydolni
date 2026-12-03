import { describe, expect, it } from "vitest";
import type { CatalogRace } from "./race-catalog";
import { raceCitySlug, raceFeeds, racesForFeed } from "./race-feeds";
import { racesToIcs } from "./race-ics";

const base = { sourceUrl: "https://example.org/x", checkedAt: "2026-11-20" };
const races: CatalogRace[] = [
  { ...base, id: "a", name: "A", city: "Łódź", date: "2027-03-01", distancesKm: [10, 5] },
  { ...base, id: "b", name: "B", city: "Warszawa", date: "2027-04-11", distancesKm: [21.0975] },
  { ...base, id: "c", name: "C", city: "Warszawa", date: "2027-05-01", distancesKm: [10] },
  { ...base, id: "old", name: "Old", city: "Gdańsk", date: "2026-01-01", distancesKm: [10] },
];
const TODAY = "2026-12-03";

describe("raceCitySlug", () => {
  it("strips Polish diacritics and separators", () => {
    expect(raceCitySlug("Łódź")).toBe("lodz");
    expect(raceCitySlug("Zielona Góra")).toBe("zielona-gora");
    expect(raceCitySlug("  Bielsko-Biała ")).toBe("bielsko-biala");
    expect(raceCitySlug("---")).toBe("");
  });
});

describe("raceFeeds", () => {
  it("lists only feeds with upcoming races: distances first, then cities A–Z", () => {
    expect(raceFeeds(races, TODAY).map((f) => `${f.kind}:${f.slug}:${f.count}`)).toEqual([
      "distance:5-km:1",
      "distance:10-km:2",
      "distance:polmaraton:1",
      "city:lodz:1",
      "city:warszawa:2",
    ]);
  });
});

describe("racesForFeed", () => {
  it("filters by city and by distance, skipping past races", () => {
    expect(racesForFeed(races, "warszawa", TODAY)?.races.map((r) => r.id)).toEqual(["b", "c"]);
    expect(racesForFeed(races, "10-km", TODAY)?.races.map((r) => r.id)).toEqual(["a", "c"]);
  });
  it("returns null for unknown slugs and for cities with only past races", () => {
    expect(racesForFeed(races, "krakow", TODAY)).toBeNull();
    expect(racesForFeed(races, "gdansk", TODAY)).toBeNull();
    expect(racesForFeed(races, "maraton", TODAY)).toBeNull();
  });
  it("feeds a valid VCALENDAR with only the matching races", () => {
    const hit = racesForFeed(races, "warszawa", TODAY)!;
    const ics = racesToIcs(hit.races, new Date("2026-12-03T10:00:00Z"), { today: TODAY, name: "Starty" });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("UID:start-b@");
    expect(ics).not.toContain("UID:start-a@");
  });
});
