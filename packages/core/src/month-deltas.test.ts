import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { monthDeltas, monthWindows } from "./month-deltas";
import type { TrendDay } from "./trends";

const run = (date: string, distanceKm: number) => ({ date, distanceKm });

describe("monthWindows (#1569)", () => {
  it("compares the month in progress with the same day count of the last month", () => {
    expect(monthWindows("2026-12-07")).toEqual({
      current: { start: "2026-12-01", end: "2026-12-07" },
      previous: { start: "2026-11-01", end: "2026-11-07" },
    });
  });
  it("clamps to a shorter previous month", () => {
    expect(monthWindows("2026-03-31").previous).toEqual({ start: "2026-02-01", end: "2026-02-28" });
    expect(monthWindows("2028-03-30").previous).toEqual({ start: "2028-02-01", end: "2028-02-29" });
  });
  it("crosses the year boundary", () => {
    expect(monthWindows("2027-01-15").previous).toEqual({ start: "2026-12-01", end: "2026-12-15" });
  });
});

describe("monthDeltas (#1569)", () => {
  const today = "2026-12-20";
  const runs = [
    run("2026-11-02", 10), run("2026-11-08", 12), run("2026-11-16", 18), run("2026-11-25", 30),
    run("2026-12-03", 10), run("2026-12-09", 15), run("2026-12-14", 21), run("2026-12-18", 8),
  ];

  it("ignores runs of the previous month after the same day number", () => {
    const d = monthDeltas({ days: [], runs, today });
    const km = d.find((x) => x.key === "runKm")!;
    // previous: 1–20 Nov = 10+12+18 = 40; current: 10+15+21+8 = 54
    expect(km).toEqual({ key: "runKm", current: 54, previous: 40, diff: 14, pct: 35 });
    expect(d.find((x) => x.key === "sessions")).toMatchObject({ current: 4, previous: 3, diff: 1 });
    expect(d.find((x) => x.key === "longRunKm")).toMatchObject({ current: 21, previous: 18, diff: 3 });
  });

  it("omits run metrics when the previous period has too little data", () => {
    expect(monthDeltas({ days: [], runs: [run("2026-11-03", 5), run("2026-12-03", 8)], today })).toEqual([]);
  });

  it("omits nothing-to-compare metrics when this month has no run yet", () => {
    const d = monthDeltas({ days: [], runs: runs.filter((r) => r.date < "2026-12-01"), today: "2026-12-02" });
    expect(d.map((x) => x.key)).not.toContain("longRunKm");
  });

  const days = (from: string, n: number, f: (i: number) => Partial<TrendDay>): TrendDay[] =>
    Array.from({ length: n }, (_, i) => ({ day: addDays(from, i), ...f(i) }));

  it("adds kcal and weight only with enough logged days in both periods", () => {
    const rich = [
      ...days("2026-11-01", 20, () => ({ intakeKcal: 2400 })),
      ...days("2026-12-01", 20, () => ({ intakeKcal: 2300 })),
      ...days("2026-11-01", 20, (i) => (i % 5 === 0 ? { weightKg: 72 } : {})).map((d, i) => ({ ...d, intakeKcal: 2400, ...(i % 5 === 0 ? { weightKg: 72 } : {}) })),
    ];
    const byDay = new Map<string, TrendDay>();
    for (const d of rich) byDay.set(d.day, { ...byDay.get(d.day), ...d });
    for (const d of days("2026-12-01", 20, (i) => (i % 5 === 0 ? { weightKg: 71.4 } : {}))) byDay.set(d.day, { ...byDay.get(d.day), ...d });
    const out = monthDeltas({ days: [...byDay.values()], runs: [], today });
    expect(out.find((x) => x.key === "kcal")).toMatchObject({ current: 2300, previous: 2400, diff: -100, pct: -4 });
    expect(out.find((x) => x.key === "weightKg")).toMatchObject({ current: 71.4, previous: 72, diff: -0.6, pct: null });

    const thin = monthDeltas({ days: days("2026-12-01", 20, () => ({ intakeKcal: 2300, weightKg: 71 })), runs: [], today });
    expect(thin).toEqual([]);
  });

  it("ignores zero and invalid values and never returns -0", () => {
    const out = monthDeltas({
      days: [...days("2026-11-01", 20, () => ({ intakeKcal: 2000 })), ...days("2026-12-01", 20, () => ({ intakeKcal: 2000 })), ...days("2026-12-01", 3, () => ({ intakeKcal: 0 }))],
      runs: [],
      today,
    });
    const kcal = out.find((x) => x.key === "kcal")!;
    expect(kcal.diff).toBe(0);
    expect(Object.is(kcal.diff, -0)).toBe(false);
  });
});

describe("monthDeltaParams (#1569)", () => {
  const fmt = (n: number, d: number) => n.toFixed(d).replace(".", ",");
  it("formats signs, whole sessions and the optional percent", async () => {
    const { monthDeltaParams } = await import("./month-deltas");
    expect(monthDeltaParams({ key: "runKm", current: 54, previous: 40, diff: 14, pct: 35 }, fmt)).toEqual({ value: "54,0", delta: "+14,0", pct: ", +35%" });
    expect(monthDeltaParams({ key: "sessions", current: 4, previous: 5, diff: -1, pct: -20 }, fmt)).toEqual({ value: "4", delta: "−1", pct: ", −20%" });
    expect(monthDeltaParams({ key: "weightKg", current: 71.4, previous: 72, diff: -0.6, pct: null }, fmt).pct).toBe("");
  });
});
