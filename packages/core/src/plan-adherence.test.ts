import { describe, expect, it } from "vitest";
import type { AdaptDay } from "./plan-adapt";
import { adaptNextWeek, MISSED_WEEK_FACTOR, weeklyAdherence } from "./plan-adherence";
import { WEEK_RULES } from "./rules";

let n = 0;
const day = (date: string, km: number, status: AdaptDay["status"], extra: Partial<AdaptDay> = {}): AdaptDay => ({
  id: `a${++n}`,
  date,
  unit: "E1",
  distanceKm: km,
  durationS: 0,
  kind: "run",
  status,
  ...extra,
});

// Monday 16.11.2026 … Sunday 22.11.2026
const week = (statuses: AdaptDay["status"][]) => statuses.map((s, i) => day(`2026-11-${16 + i * 2}`, 8, s));
const WEEK_OF = "2026-11-18";

describe("weeklyAdherence", () => {
  it("full week done: sums, counts and KEEP", () => {
    const r = weeklyAdherence(week(["done", "done", "changed", "done"]), { weekOf: WEEK_OF });
    expect(r.weekStart).toBe("2026-11-16");
    expect(r.weekEnd).toBe("2026-11-22");
    expect(r.plannedKm).toBe(32);
    expect(r.doneKm).toBe(32);
    expect(r.counts).toEqual({ planned: 0, done: 3, changed: 1, skipped: 0 });
    expect(r.completion).toBe(1);
    expect(r.next).toMatchObject({ code: "KEEP", reasons: ["ON_TRACK"], factor: 1, referenceKm: 32 });
  });

  it("two of four skipped: repeat the week", () => {
    const r = weeklyAdherence(week(["done", "skipped", "done", "skipped"]), { weekOf: WEEK_OF });
    expect(r.completion).toBe(0.5);
    expect(r.doneKm).toBe(16);
    expect(r.next).toMatchObject({ code: "REPEAT_WEEK", reasons: ["PARTLY_DONE"], factor: 1 });
  });

  it("mostly missed: reduce load by the recovery factor", () => {
    const r = weeklyAdherence(week(["done", "skipped", "skipped", "planned"]), { weekOf: WEEK_OF });
    expect(r.completion).toBe(0.25);
    expect(r.counts.planned).toBe(1);
    expect(r.next).toMatchObject({ code: "REDUCE_LOAD", reasons: ["MOSTLY_MISSED"], factor: MISSED_WEEK_FACTOR, referenceKm: 25.6 });
  });

  it("illness feeling wins over a fully done week", () => {
    const r = weeklyAdherence(week(["done", "done", "done", "done"]), { weekOf: WEEK_OF, feeling: "ill" });
    expect(r.next).toMatchObject({ code: "REDUCE_LOAD", reasons: ["FEELING_ILL"], factor: 0.6 });
  });

  it("pain and tiredness reduce the next week", () => {
    const days = week(["done", "done", "done", "done"]);
    expect(weeklyAdherence(days, { weekOf: WEEK_OF, feeling: "pain" }).next.reasons).toEqual(["FEELING_PAIN"]);
    const tired = weeklyAdherence(days, { weekOf: WEEK_OF, feeling: "tired" }).next;
    expect(tired).toMatchObject({ code: "REDUCE_LOAD", reasons: ["FEELING_TIRED"], factor: 0.75 });
  });

  it("a load spike lowers the factor even when the week was done", () => {
    const r = weeklyAdherence(week(["done", "done", "done", "done"]), { weekOf: WEEK_OF, load: { state: "productive", spike: true } });
    expect(r.next).toMatchObject({ code: "REDUCE_LOAD", reasons: ["LOAD_HIGH"], factor: MISSED_WEEK_FACTOR });
  });

  it("extra unplanned run: counted, flagged when big, never adds load", () => {
    const days = week(["done", "done", "done", "done"]);
    const small = weeklyAdherence(days, { weekOf: WEEK_OF, extra: { runs: 1, km: 2 } });
    expect(small.extraRuns).toBe(1);
    expect(small.extraKm).toBe(2);
    expect(small.next.reasons).toEqual(["ON_TRACK"]);
    const big = weeklyAdherence(days, { weekOf: WEEK_OF, extra: { runs: 2, km: 12 } });
    expect(big.next.reasons).toEqual(["ON_TRACK", "EXTRA_RUNS"]);
    expect(big.next.factor).toBe(1);
  });

  it("week with no plan: NO_PLAN and no reference", () => {
    const r = weeklyAdherence([day("2026-11-30", 8, "planned")], { weekOf: WEEK_OF, extra: { runs: 1, km: 5 } });
    expect(r.completion).toBeNull();
    expect(r.counts).toEqual({ planned: 0, done: 0, changed: 0, skipped: 0 });
    expect(r.extraKm).toBe(5);
    expect(r.next).toEqual({ code: "NO_PLAN", reasons: ["NO_PLAN"], factor: 1, referenceKm: null });
  });

  it("only days of the reviewed week are counted (Monday and Sunday edges)", () => {
    const days = [day("2026-11-15", 10, "done"), day("2026-11-16", 5, "done"), day("2026-11-22", 7, "done"), day("2026-11-23", 10, "done")];
    const r = weeklyAdherence(days, { weekOf: "2026-11-22" });
    expect(r.plannedKm).toBe(12);
  });

  it("time-based days are summed separately and the proposal never raises load", () => {
    const days = [day("2026-11-17", 0, "done", { durationS: 1800 }), day("2026-11-19", 0, "done", { durationS: 2400 })];
    const r = weeklyAdherence(days, { weekOf: WEEK_OF });
    expect(r.plannedDurationS).toBe(4200);
    expect(r.doneDurationS).toBe(4200);
    expect(r.next.factor).toBeLessThanOrEqual(1 + WEEK_RULES.maxVolumeIncrease);
  });

  it("never proposes a factor above 1 for any status mix or feeling", () => {
    const statuses: AdaptDay["status"][] = ["planned", "done", "changed", "skipped"];
    for (const a of statuses) for (const b of statuses) for (const feeling of [null, "tired", "ill", "pain"] as const) {
      const r = weeklyAdherence(week([a, b, a]), { weekOf: WEEK_OF, feeling });
      expect(r.next.factor).toBeLessThanOrEqual(1);
      expect(r.next.factor).toBeGreaterThan(0);
    }
  });
});

describe("adaptNextWeek", () => {
  const reduce = { code: "REDUCE_LOAD", factor: 0.8 } as const;
  // Monday 23.11.2026 … Sunday 29.11.2026
  const next = [
    day("2026-11-23", 10, "done"),
    day("2026-11-25", 10, "planned"),
    day("2026-11-27", 2, "planned"),
    day("2026-11-29", 20, "planned"),
    day("2026-11-30", 10, "planned"),
  ];

  it("shortens only pending runs of that week from the given day, never lengthens", () => {
    const changes = adaptNextWeek(next, { proposal: reduce, from: "2026-11-24" });
    expect(changes.map((c) => [c.date, c.action, c.action === "shorten" ? c.distanceKm : null])).toEqual([
      ["2026-11-25", "shorten", 8],
      ["2026-11-27", "shorten", 1.5],
      ["2026-11-29", "shorten", 16],
    ]);
    expect(changes.every((c) => c.reason === "adherenceEase")).toBe(true);
  });

  it("leaves races and non-reducing proposals alone", () => {
    expect(adaptNextWeek([day("2026-11-25", 21, "planned", { kind: "race" })], { proposal: reduce, from: "2026-11-24" })).toEqual([]);
    for (const code of ["KEEP", "REPEAT_WEEK", "NO_PLAN"] as const) expect(adaptNextWeek(next, { proposal: { code, factor: 1 }, from: "2026-11-24" })).toEqual([]);
  });

  it("scales time-based days in 5-minute steps", () => {
    const [c] = adaptNextWeek([day("2026-11-25", 0, "planned", { durationS: 3600 })], { proposal: reduce, from: "2026-11-24" });
    expect(c).toMatchObject({ action: "shorten", distanceKm: 0, durationS: 3000 });
  });
});
