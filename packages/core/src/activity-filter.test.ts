import { describe, expect, it } from "vitest";
import type { ActivitySport } from "./activity-model";
import { filterActivities, HILLY_MIN_CLIMB_PER_KM, journalQuery, periodRange, sportsInRows } from "./activity-filter";

const row = (local_date: string, sport?: ActivitySport) => ({ local_date, sport });
const rows = [row("2026-12-07", "run"), row("2026-11-20", "ride"), row("2026-11-10", "run"), row("2026-01-02", "strength"), row("2025-12-31", "run"), row("2026-02-02")];

describe("filterActivities", () => {
  it("returns everything without a filter and keeps the order", () => {
    expect(filterActivities(rows, {})).toEqual(rows);
    expect(filterActivities(rows, { sports: [] })).toEqual(rows);
  });
  it("filters by sport, treating a missing sport as a run", () => {
    expect(filterActivities(rows, { sports: ["run"] }).map((r) => r.local_date)).toEqual(["2026-12-07", "2026-11-10", "2025-12-31", "2026-02-02"]);
    expect(filterActivities(rows, { sports: ["ride", "strength"] }).map((r) => r.local_date)).toEqual(["2026-11-20", "2026-01-02"]);
  });
  it("filters by an inclusive date range", () => {
    expect(filterActivities(rows, { from: "2026-11-10", to: "2026-11-20" }).map((r) => r.local_date)).toEqual(["2026-11-20", "2026-11-10"]);
  });
  it("combines sport and period; no match gives an empty list", () => {
    expect(filterActivities(rows, { sports: ["strength"], ...periodRange("4weeks", "2026-12-08") })).toEqual([]);
  });
});

describe("periodRange", () => {
  it("covers 28 days ending today, inclusive", () => {
    expect(periodRange("4weeks", "2026-12-08")).toEqual({ from: "2026-11-11", to: "2026-12-08" });
    expect(filterActivities(rows, periodRange("4weeks", "2026-12-08")).map((r) => r.local_date)).toEqual(["2026-12-07", "2026-11-20"]);
  });
  it("covers the calendar year of today", () => {
    expect(periodRange("year", "2026-12-08")).toEqual({ from: "2026-01-01", to: "2026-12-08" });
  });
  it("is open for all time and for a bad date", () => {
    expect(periodRange("all", "2026-12-08")).toEqual({ from: null, to: null });
    expect(periodRange("year", "nope")).toEqual({ from: null, to: null });
  });
});

describe("sportsInRows", () => {
  it("lists present sports in display order", () => {
    expect(sportsInRows(rows)).toEqual(["run", "ride", "strength"]);
    expect(sportsInRows([])).toEqual([]);
  });
});

describe("filterActivities text query", () => {
  const text = [
    { local_date: "2026-12-07", sport: "run" as ActivitySport, title: "Poranny bieg na Łące", notes: null },
    { local_date: "2026-12-01", sport: "ride" as ActivitySport, title: null, notes: "Wyścig w deszczu, kontuzja kolana" },
    { local_date: "2026-11-20", sport: "run" as ActivitySport, title: "Easy", notes: "lAka za domem" },
    { local_date: "2026-01-02", sport: "run" as ActivitySport },
  ];
  it("matches Polish diacritics and case in title and note", () => {
    expect(filterActivities(text, { query: "łąka" }).map((r) => r.local_date)).toEqual(["2026-11-20"]);
    expect(filterActivities(text, { query: "ŁĄCE" }).map((r) => r.local_date)).toEqual(["2026-12-07"]);
    expect(filterActivities(text, { query: "kontuzja" }).map((r) => r.local_date)).toEqual(["2026-12-01"]);
    expect(filterActivities(text, { query: "wyscig" }).map((r) => r.local_date)).toEqual(["2026-12-01"]);
  });
  it("ignores empty, whitespace and one-character queries", () => {
    for (const query of ["", "   ", " a ", null, undefined]) expect(filterActivities(text, { query })).toEqual(text);
  });
  it("composes with sport and period and can give an empty list", () => {
    expect(filterActivities(text, { query: "wyscig", sports: ["run"] })).toEqual([]);
    expect(filterActivities(text, { query: "lac", from: "2026-12-01", to: "2026-12-31" }).map((r) => r.local_date)).toEqual(["2026-12-07"]);
    expect(filterActivities(text, { query: "zzz" })).toEqual([]);
  });
  it("journalQuery normalises and reports inactive queries", () => {
    expect(journalQuery("  ŁĄka  ")).toBe("laka");
    expect(journalQuery("a")).toBeNull();
  });
});

describe("hilly filter (#2221)", () => {
  const row = (id: string, km: number, gain: number | null) => ({ id, sport: "run" as const, local_date: "2026-12-10", distance_m: km * 1000, elevation_gain_m: gain });
  const rows = [row("flat", 10, 40), row("edge", 10, 150), row("hill", 8, 400), row("noData", 10, null), row("short", 0.5, 100)];
  it("keeps runs with at least 15 m per km; rows without elevation or under 1 km drop out", () => {
    expect(filterActivities(rows, { hilly: true }).map((r) => r.id)).toEqual(["edge", "hill"]);
    expect(HILLY_MIN_CLIMB_PER_KM).toBe(15);
  });
  it("off by default and combines with the other filters", () => {
    expect(filterActivities(rows, {})).toHaveLength(5);
    expect(filterActivities(rows, { hilly: true, from: "2026-12-11" })).toEqual([]);
  });
});

