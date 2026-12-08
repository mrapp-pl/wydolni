import { describe, expect, it } from "vitest";
import type { AdaptDay } from "./plan-adapt";
import { kmDiffKind, weekConsistency, weekSentenceKind } from "./week-consistency";

// 2026-12-07 is a Monday.
const day = (id: string, date: string, status: AdaptDay["status"], unit: string | null = null): AdaptDay => ({
  id,
  date,
  unit,
  distanceKm: 8,
  durationS: 0,
  kind: "run",
  status,
});

describe("weekConsistency", () => {
  it("returns null without a plan in that week", () => {
    expect(weekConsistency([day("a", "2026-11-30", "done")], { weekOf: "2026-12-09", today: "2026-12-13" })).toBeNull();
    expect(weekConsistency([], { weekOf: "2026-12-09", today: "2026-12-13" })).toBeNull();
  });

  it("counts done, shifted and missed after the week is over", () => {
    const w = weekConsistency(
      [day("a", "2026-12-07", "done"), day("b", "2026-12-09", "changed"), day("c", "2026-12-11", "skipped"), day("d", "2026-12-13", "planned")],
      { weekOf: "2026-12-10", today: "2026-12-14" },
    )!;
    expect(w.planned).toBe(4);
    expect(w.counts).toEqual({ done: 1, shifted: 1, missed: 2, upcoming: 0 });
    expect(w.finished).toBe(2);
    expect(w.weekStart).toBe("2026-12-07");
    expect(w.sessions.map((s) => s.state)).toEqual(["done", "shifted", "missed", "missed"]);
  });

  it("keeps future planned days as upcoming, today included", () => {
    const w = weekConsistency([day("a", "2026-12-07", "done"), day("b", "2026-12-09", "planned"), day("c", "2026-12-11", "planned")], {
      weekOf: "2026-12-09",
      today: "2026-12-09",
    })!;
    expect(w.counts).toEqual({ done: 1, shifted: 0, missed: 0, upcoming: 2 });
  });

  it("reports the long run state", () => {
    const long = (status: AdaptDay["status"]) =>
      weekConsistency([day("a", "2026-12-08", "done"), day("b", "2026-12-13", status, "D1")], { weekOf: "2026-12-08", today: "2026-12-14" })!.longRun;
    expect(long("done")).toBe("done");
    expect(long("changed")).toBe("shifted");
    expect(long("skipped")).toBe("missed");
    expect(weekConsistency([day("a", "2026-12-08", "done")], { weekOf: "2026-12-08", today: "2026-12-14" })!.longRun).toBe("none");
  });

  it("counts extra unplanned run days once, only inside the week", () => {
    const w = weekConsistency([day("a", "2026-12-08", "done")], {
      weekOf: "2026-12-08",
      today: "2026-12-14",
      runDates: ["2026-12-08", "2026-12-10", "2026-12-10", "2026-12-12", "2026-12-15", "2026-12-06"],
    })!;
    expect(w.extraRuns).toBe(2);
  });
});

describe("weekSentenceKind", () => {
  const w = (statuses: AdaptDay["status"][], today: string, longIdx = -1) =>
    weekConsistency(
      statuses.map((s, i) => day(`d${i}`, `2026-12-${String(7 + i).padStart(2, "0")}`, s, i === longIdx ? "D1" : null)),
      { weekOf: "2026-12-07", today },
    )!;
  it("picks the wording", () => {
    expect(weekSentenceKind(w(["planned", "planned"], "2026-12-07"))).toBe("allUpcoming");
    expect(weekSentenceKind(w(["done", "changed"], "2026-12-14"))).toBe("allDone");
    expect(weekSentenceKind(w(["done", "skipped", "done"], "2026-12-14", 2))).toBe("withLong");
    expect(weekSentenceKind(w(["done", "skipped"], "2026-12-14"))).toBe("plain");
  });
});

describe("weekConsistency kmVsPlan", () => {
  const plan = [day("a", "2026-12-07", "done"), day("b", "2026-12-09", "planned"), day("c", "2026-12-11", "planned")];
  const at = (today: string, runs: { date: string; distanceKm: number }[] | undefined, days = plan) => weekConsistency(days, { weekOf: today, today, runs })!;

  it("is null when no runs are passed", () => {
    expect(at("2026-12-10", undefined).kmVsPlan).toBeNull();
  });
  it("is null when no plan distance is due yet (week just started)", () => {
    expect(at("2026-12-07", [], [day("a", "2026-12-07", "planned"), day("b", "2026-12-09", "planned")]).kmVsPlan).toBeNull();
  });
  it("all done on plan", () => {
    const k = at("2026-12-10", [{ date: "2026-12-07", distanceKm: 8 }, { date: "2026-12-09", distanceKm: 8 }], [day("a", "2026-12-07", "done"), day("b", "2026-12-09", "done"), day("c", "2026-12-11", "planned")]).kmVsPlan!;
    expect(k).toEqual({ plannedKm: 16, loggedKm: 16, diffKm: 0 });
    expect(kmDiffKind(k)).toBe("on");
  });
  it("a missed session counts as planned km that were not run", () => {
    const k = at("2026-12-10", [{ date: "2026-12-07", distanceKm: 8 }]).kmVsPlan!;
    expect(k).toEqual({ plannedKm: 16, loggedKm: 8, diffKm: -8 });
    expect(kmDiffKind(k)).toBe("under");
  });
  it("an extra unplanned run shows as km over plan", () => {
    const k = at("2026-12-10", [{ date: "2026-12-07", distanceKm: 8 }, { date: "2026-12-08", distanceKm: 3.4 }, { date: "2026-12-09", distanceKm: 8 }], [day("a", "2026-12-07", "done"), day("b", "2026-12-09", "done")]).kmVsPlan!;
    expect(k).toEqual({ plannedKm: 16, loggedKm: 19.4, diffKm: 3.4 });
    expect(kmDiffKind(k)).toBe("over");
  });
  it("ignores skipped plan days, other weeks and future or invalid runs", () => {
    const days = [day("a", "2026-12-07", "done"), day("b", "2026-12-08", "skipped")];
    const k = at("2026-12-10", [{ date: "2026-12-07", distanceKm: 8 }, { date: "2026-11-30", distanceKm: 20 }, { date: "2026-12-12", distanceKm: 9 }, { date: "2026-12-09", distanceKm: Number.NaN }], days).kmVsPlan!;
    expect(k).toEqual({ plannedKm: 8, loggedKm: 8, diffKm: 0 });
  });
  it("treats a difference under 1 km as on plan", () => {
    expect(kmDiffKind({ diffKm: 0.9 })).toBe("on");
    expect(kmDiffKind({ diffKm: -0.9 })).toBe("on");
    expect(kmDiffKind({ diffKm: 1 })).toBe("over");
    expect(kmDiffKind({ diffKm: -1 })).toBe("under");
  });
});
