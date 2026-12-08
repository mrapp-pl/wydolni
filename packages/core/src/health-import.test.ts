import { describe, expect, it } from "vitest";
import { type HealthRecord, mapHealthRecords, mapHealthSport, sleepDay } from "./health-import";

const AH = "apple_health";
const HC = "health_connect";

describe("mapHealthRecords", () => {
  it("sen przez północ trafia do dnia przebudzenia (Warszawa, zima)", () => {
    const r = mapHealthRecords([{ kind: "sleep", source: AH, id: "s1", start: "2026-11-02T22:00:00Z", end: "2026-11-03T05:30:00Z" }]);
    expect(r.wellness).toEqual([{ day: "2026-11-03", source: AH, sleep_minutes: 450 }]);
  });

  it("dzień po zmianie czasu (25.10.2026, doba ma 25 h): dzień z czasu lokalnego", () => {
    expect(sleepDay("2026-10-25T23:30:00Z")).toBe("2026-10-26");
    expect(sleepDay("2026-10-25T21:30:00Z")).toBe("2026-10-25");
    const r = mapHealthRecords([{ kind: "sleep", source: HC, id: "s2", start: "2026-10-25T20:00:00Z", end: "2026-10-26T04:00:00Z" }]);
    expect(r.wellness[0]).toMatchObject({ day: "2026-10-26", sleep_minutes: 480 });
  });

  it("duplikaty po źródło+id są odrzucane, to samo id z innego źródła nie", () => {
    const w: HealthRecord = { kind: "weight", source: AH, id: "w1", at: "2026-12-01T07:00:00Z", value: 80, unit: "kg" };
    const r = mapHealthRecords([w, w, { ...w, source: HC }]);
    expect(r.rejected).toEqual([{ id: "w1", source: AH, reason: "duplicate" }]);
  });

  it("wartości spoza zakresu są odrzucane z powodem", () => {
    const r = mapHealthRecords([
      { kind: "resting_hr", source: AH, id: "a", at: "2026-12-01T06:00:00Z", bpm: 0 },
      { kind: "weight", source: AH, id: "b", at: "2026-12-01T06:00:00Z", value: 12, unit: "kg" },
      { kind: "weight", source: AH, id: "c", at: "2026-12-01T06:00:00Z", value: 500, unit: "kg" },
      { kind: "hrv", source: AH, id: "d", at: "2026-12-01T06:00:00Z", ms: 1 },
      { kind: "steps", source: HC, id: "e", start: "2026-12-01T06:00:00Z", end: "2026-12-01T07:00:00Z", count: -5 },
    ]);
    expect(r.wellness).toEqual([]);
    expect(r.rejected.map((x) => x.reason)).toEqual(Array(5).fill("out_of_range"));
  });

  it("odrzuca Stravę, nieznane źródło i puste id", () => {
    const base = { kind: "resting_hr" as const, at: "2026-12-01T06:00:00Z", bpm: 55 };
    const r = mapHealthRecords([
      { ...base, source: "strava", id: "1" },
      { ...base, source: "garmin_x", id: "2" },
      { ...base, source: AH, id: " " },
    ]);
    expect(r.rejected.map((x) => x.reason)).toEqual(["strava_not_allowed", "unknown_source", "bad_id"]);
    expect(r.wellness).toEqual([]);
  });

  it("jednostki wagi: funty i gramy → kg z zaokrągleniem do 0,1; ostatni pomiar dnia wygrywa", () => {
    const r = mapHealthRecords([
      { kind: "weight", source: AH, id: "1", at: "2026-12-01T05:00:00Z", value: 176.4, unit: "lb" },
      { kind: "weight", source: AH, id: "2", at: "2026-12-01T18:00:00Z", value: 79800, unit: "g" },
      { kind: "weight", source: AH, id: "3", at: "2026-12-01T06:00:00Z", value: 81, unit: "kg" },
    ]);
    expect(r.wellness).toEqual([{ day: "2026-12-01", source: AH, weight_kg: 79.8 }]);
  });

  it("kroki z kilku rekordów sumują się w dniu lokalnym (23:30 UTC = już następny dzień)", () => {
    const r = mapHealthRecords([
      { kind: "steps", source: HC, id: "1", start: "2026-12-01T10:00:00Z", end: "2026-12-01T11:00:00Z", count: 3000 },
      { kind: "steps", source: HC, id: "2", start: "2026-12-01T23:30:00Z", end: "2026-12-02T00:00:00Z", count: 200 },
      { kind: "steps", source: HC, id: "3", start: "2026-12-02T08:00:00Z", end: "2026-12-02T09:00:00Z", count: 1000 },
    ]);
    expect(r.wellness.map((x) => [x.day, x.steps])).toEqual([["2026-12-01", 3000], ["2026-12-02", 1200]]);
  });

  it("trening: sport, czas, dystans; zły przedział czasu odrzucony", () => {
    const r = mapHealthRecords([
      { kind: "workout", source: AH, id: "w", sport: "Running", start: "2026-12-01T06:00:00Z", end: "2026-12-01T06:45:00Z", distanceM: 8123.4, avgHr: 151 },
      { kind: "workout", source: AH, id: "x", sport: "Running", start: "2026-12-01T07:00:00Z", end: "2026-12-01T06:00:00Z" },
      { kind: "workout", source: AH, id: "y", sport: "Yoga", start: "2026-12-01T07:00:00Z", end: "not-a-date" },
    ]);
    expect(r.workouts).toEqual([
      { source: AH, externalId: "w", sport: "run", day: "2026-12-01", startIso: "2026-12-01T06:00:00Z", durationS: 2700, distanceM: 8123, avgHr: 151 },
    ]);
    expect(r.rejected.map((x) => x.reason)).toEqual(["bad_range", "bad_time"]);
  });

  it("mapHealthSport", () => {
    expect(mapHealthSport("Trail Running")).toBe("trail_run");
    expect(mapHealthSport("yoga")).toBe("other");
  });

  it("odrzuca brakujące lub nieczytelne znaczniki czasu oraz nieznaną jednostkę wagi", () => {
    const bad = (x: unknown) => x as HealthRecord;
    const r = mapHealthRecords([
      bad({ kind: "resting_hr", source: AH, id: "1", at: "", bpm: 55 }),
      bad({ kind: "steps", source: HC, id: "2", start: "2026-12-01T10:00:00Z", count: 100 }),
      bad({ kind: "sleep", source: HC, id: "3", start: "yesterday", end: "2026-12-01T06:00:00Z" }),
      bad({ kind: "weight", source: AH, id: "4", at: "2026-12-01T07:00:00Z", value: 12, unit: "st" }),
    ]);
    expect(r.wellness).toEqual([]);
    expect(r.rejected.map((x) => x.reason)).toEqual(["bad_time", "bad_time", "bad_time", "bad_unit"]);
  });
});
