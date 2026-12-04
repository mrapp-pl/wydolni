import { describe, expect, it } from "vitest";
import { parseCatalogRace } from "./race-catalog";
import { buildRaceFile, EMPTY_RACE_FORM, parseOtherDistances, raceSlug, slugify, type RaceFormInput } from "./race-file-builder";

const TODAY = "2026-12-04";
const valid: RaceFormInput = {
  ...EMPTY_RACE_FORM,
  name: "Półmaraton Przykładowy",
  city: "Łódź",
  date: "2027-04-18",
  presetDistances: [10, 21.0975],
  sourceUrl: "https://organizator.example/",
};

describe("slugify / raceSlug", () => {
  it("transliterates Polish letters", () => {
    expect(slugify("Zażółć gęślą jaźń — ŁÓDŹ!")).toBe("zazolc-gesla-jazn-lodz");
  });
  it("adds year, and the city only when the name lacks it", () => {
    expect(raceSlug("Półmaraton Przykładowy", "Łódź", "2027-04-18")).toBe("polmaraton-przykladowy-lodz-2027");
    expect(raceSlug("Półmaraton Warszawski", "Warszawa", "2027-03-28")).toBe("polmaraton-warszawski-2027");
  });
  it("tolerates a missing date and caps the length", () => {
    expect(raceSlug("Bieg", "", "")).toBe("bieg");
    expect(raceSlug("x".repeat(200), "", "2027-01-01").length).toBeLessThanOrEqual(80);
  });
});

describe("parseOtherDistances", () => {
  it("accepts decimal comma and dot, spaces and semicolons", () => {
    expect(parseOtherDistances("7,5 15; 3.5")).toEqual({ km: [7.5, 15, 3.5], invalid: [] });
  });
  it("reports unparseable tokens", () => {
    expect(parseOtherDistances("7,5 dużo 1,2,3")).toEqual({ km: [7.5], invalid: ["dużo", "1,2,3"] });
  });
});

describe("buildRaceFile", () => {
  it("produces a file the catalogue validator accepts, with checkedAt from `today`", () => {
    const r = buildRaceFile(valid, TODAY);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.filename).toBe(`${r.id}.json`);
    expect(r.json.endsWith("}\n")).toBe(true);
    const parsed = parseCatalogRace(JSON.parse(r.json));
    expect(parsed.ok && parsed.race.checkedAt).toBe(TODAY);
    expect(JSON.parse(r.json).distancesKm).toEqual([21.0975, 10]);
    expect(Object.keys(JSON.parse(r.json))).toEqual(["id", "name", "city", "date", "distancesKm", "sourceUrl", "checkedAt"]);
  });

  it("includes optional fields only when filled", () => {
    const r = buildRaceFile(
      { ...valid, registrationDate: "2027-01-10", registrationTime: "12:00", timeLimitMinutes: "180", surface: "road", profile: "flat", courseNote: "Dwie pętle." },
      TODAY,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(JSON.parse(r.json)).toMatchObject({ registrationOpens: { date: "2027-01-10", time: "12:00" }, timeLimitMinutes: 180, surface: "road", profile: "flat", courseNote: "Dwie pętle." });
  });

  it("merges preset and other distances without duplicates", () => {
    const r = buildRaceFile({ ...valid, presetDistances: [10], otherDistances: "10 7,5" }, TODAY);
    expect(r.ok && JSON.parse(r.json).distancesKm).toEqual([10, 7.5]);
  });

  it("returns one message per field for an empty form", () => {
    const r = buildRaceFile(EMPTY_RACE_FORM, TODAY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(["city", "date", "distancesKm", "name", "sourceUrl"]);
  });

  it("rejects a non-https organiser link, contact data and URLs in the note", () => {
    const r = buildRaceFile({ ...valid, sourceUrl: "http://organizator.example", city: "jan@example.com", courseNote: "Więcej: www.example.pl" }, TODAY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.sourceUrl).toMatch(/https/);
    expect(r.errors.city).toMatch(/kontakt/);
    expect(r.errors.courseNote).toMatch(/adres/);
  });

  it("maps registration and time-limit errors to their fields", () => {
    const r = buildRaceFile({ ...valid, registrationDate: "2027-05-01", timeLimitMinutes: "2,5" }, TODAY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.registrationDate).toMatch(/przed dniem startu/);
    expect(r.errors.timeLimitMinutes).toBeDefined();
  });

  it("flags a race date earlier than today on the date field", () => {
    const r = buildRaceFile({ ...valid, date: "2026-01-01" }, TODAY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.date).toMatch(/dziś/);
  });

  it("reports an unreadable extra distance", () => {
    const r = buildRaceFile({ ...valid, otherDistances: "daleko" }, TODAY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.otherDistances).toMatch(/daleko/);
  });
});
