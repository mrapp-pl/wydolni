import { describe, expect, it } from "vitest";
import { weekWithAvailableSessions } from "./plan-availability";
import type { StoredPlanDay } from "./plan-week";

const day = (date: string, unit: string | null, distanceKm: number, kind: "run" | "race" = "run"): StoredPlanDay => ({
  date,
  unit,
  distanceKm,
  work: {},
  kind,
});

// pon E1, wt P1 (akcent), czw E1, sob V1 (akcent), nie D1 (długi)
const week5 = [
  day("2026-12-07", "E1", 8),
  day("2026-12-08", "P1", 10),
  day("2026-12-10", "E1", 9),
  day("2026-12-12", "V1", 11),
  day("2026-12-13", "D1", 18),
];

const dates = (days: StoredPlanDay[]) => days.map((d) => d.date);

describe("weekWithAvailableSessions", () => {
  it("1 trening: zostaje najważniejszy (akcent z większą liczbą km)", () => {
    const r = weekWithAvailableSessions(week5, 1);
    expect(dates(r.kept)).toEqual(["2026-12-12"]);
    expect(r.dropped).toHaveLength(4);
  });

  it("2 treningi: akcent i długi bieg, ale nie w kolejne dni", () => {
    const r = weekWithAvailableSessions(week5, 2);
    // V1 (sob) i D1 (nie) to dni po sobie → zamiast D1 bierzemy drugi akcent P1
    expect(dates(r.kept)).toEqual(["2026-12-08", "2026-12-12"]);
  });

  it("3 treningi: dwa akcenty + spokojny bieg, bez trudnych pod rząd", () => {
    const r = weekWithAvailableSessions(week5, 3);
    expect(r.kept).toHaveLength(3);
    expect(dates(r.kept)).toEqual(["2026-12-08", "2026-12-10", "2026-12-12"]);
  });

  it("tydzień z 3 jednostkami i limit 3 (lub więcej dni niż jednostek) — bez zmian", () => {
    const w3 = week5.slice(0, 3);
    const r = weekWithAvailableSessions(w3, 3);
    expect(r.kept).toEqual(w3);
    expect(r.dropped).toEqual([]);
  });

  it("tydzień z 4+ jednostkami, limit 3: pomija najmniej ważną", () => {
    const w4 = week5.slice(0, 4);
    const r = weekWithAvailableSessions(w4, 3);
    expect(r.kept).toHaveLength(3);
    expect(r.dropped).toHaveLength(1);
    expect(r.kept.map((d) => d.unit)).toContain("V1");
    expect(r.kept.map((d) => d.unit)).toContain("P1");
  });

  it("marszobieg (nieznana jednostka) jest spokojnym biegiem; akcent ma pierwszeństwo", () => {
    const w = [day("2026-12-07", "MW1", 6), day("2026-12-09", "P1", 8), day("2026-12-11", "MW1", 5)];
    const r = weekWithAvailableSessions(w, 1);
    expect(dates(r.kept)).toEqual(["2026-12-09"]);
  });

  it("start zostaje zawsze i liczy się do limitu", () => {
    const w = [day("2026-12-07", "E1", 8), day("2026-12-09", "P1", 10), day("2026-12-13", null, 21.1, "race")];
    const r = weekWithAvailableSessions(w, 2);
    expect(dates(r.kept)).toEqual(["2026-12-09", "2026-12-13"]);
    expect(weekWithAvailableSessions(w, 1).kept.map((d) => d.kind)).toEqual(["race"]);
  });

  it("gdy nie da się uniknąć trudnych pod rząd, nadal wypełnia limit", () => {
    const w = [day("2026-12-12", "V1", 10), day("2026-12-13", "D1", 18), day("2026-12-14", "P1", 8)];
    const r = weekWithAvailableSessions(w, 2);
    expect(r.kept).toHaveLength(2);
  });

  it("nie zmienia wejścia i zwraca dni posortowane po dacie", () => {
    const shuffled = [week5[3]!, week5[0]!, week5[4]!, week5[1]!, week5[2]!];
    const copy = [...shuffled];
    const r = weekWithAvailableSessions(shuffled, 3);
    expect(shuffled).toEqual(copy);
    expect(dates(r.kept)).toEqual([...dates(r.kept)].sort());
  });

  it("pusty tydzień", () => {
    expect(weekWithAvailableSessions([], 2)).toEqual({ kept: [], dropped: [] });
  });
});
