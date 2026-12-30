import { describe, expect, it } from "vitest";
import { weekView } from "./week-view";

describe("weekView", () => {
  const base = { date: "2026-12-03", today: "2026-12-03" };

  it("returns seven days Monday to Sunday and flags today", () => {
    const v = weekView({ ...base, planned: [], done: [] });
    expect(v.days.map((d) => d.date)).toEqual([
      "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06",
    ]);
    expect(v.days.filter((d) => d.isToday).map((d) => d.date)).toEqual(["2026-12-03"]);
    expect(v.empty).toBe(true);
  });

  it("sums planned and done per day and for the week", () => {
    const v = weekView({
      ...base,
      planned: [{ date: "2026-12-01", km: 8 }, { date: "2026-12-01", km: 2 }, { date: "2026-12-05", km: 12 }],
      done: [{ date: "2026-12-01", km: 10.04 }, { date: "2026-12-02", km: 5 }],
    });
    expect(v.days[1]).toMatchObject({ plannedKm: 10, doneKm: 10, missed: false });
    expect(v.days[2]).toMatchObject({ plannedKm: 0, doneKm: 5 });
    expect(v.plannedKm).toBe(22);
    expect(v.doneKm).toBe(15);
    expect(v.empty).toBe(false);
  });

  it("marks only past planned days with no run as missed", () => {
    const v = weekView({ ...base, planned: [{ date: "2026-12-02", km: 6 }, { date: "2026-12-03", km: 6 }, { date: "2026-12-04", km: 6 }], done: [] });
    expect(v.days.filter((d) => d.missed).map((d) => d.date)).toEqual(["2026-12-02"]);
  });

  it("ignores invalid or non-positive distances and days outside the week", () => {
    const v = weekView({ ...base, planned: [{ date: "2026-12-01", km: NaN }, { date: "2026-12-14", km: 9 }], done: [{ date: "2026-12-01", km: -3 }] });
    expect(v.empty).toBe(true);
  });

  it("marks days with logged meals and ignores dates outside the week", () => {
    const v = weekView({ ...base, planned: [], done: [], loggedDates: ["2026-12-01", "2026-12-01", "2026-12-20"] });
    expect(v.days.filter((d) => d.mealsLogged).map((d) => d.date)).toEqual(["2026-12-01"]);
  });

  it("marks days with a finished training that has no kilometres", () => {
    const v = weekView({ ...base, planned: [], done: [], trainedDates: ["2026-12-02", "2026-12-20"] });
    expect(v.days.filter((d) => d.trained).map((d) => d.date)).toEqual(["2026-12-02"]);
    expect(v.days[2]).toMatchObject({ plannedKm: 0, doneKm: 0, missed: false });
    expect(weekView({ ...base, planned: [], done: [] }).days.every((d) => !d.trained)).toBe(true);
  });

  it("has no logged marks when loggedDates is not given", () => {
    expect(weekView({ ...base, planned: [], done: [] }).days.every((d) => !d.mealsLogged)).toBe(true);
  });
});

describe("weekView sessions", () => {
  const base = { date: "2026-12-02", today: "2026-12-02", planned: [], done: [] };

  it("keeps each day's sessions and strength and calls only an empty day free", () => {
    const v = weekView({
      ...base,
      sessions: [{ date: "2026-12-01", name: "Marszobieg", code: null, race: false }],
      strength: [{ date: "2026-12-03", label: "A", done: false }],
      trainedDates: ["2026-12-04"],
    });
    expect(v.empty).toBe(false);
    expect(v.days[1]).toMatchObject({ sessions: [{ name: "Marszobieg", code: null, race: false }], free: false });
    expect(v.days[3]).toMatchObject({ strength: [{ label: "A", done: false }], free: false });
    expect(v.days[4]!.free).toBe(false);
    expect(v.days[0]!.free).toBe(true);
  });
});
