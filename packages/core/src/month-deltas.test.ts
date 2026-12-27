import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { monthDeltas, monthStrength, monthWindows } from "./month-deltas";
import type { StrengthExerciseLog, StrengthPrescription } from "./strength";
import { strengthLoadActivities } from "./strength-load";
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

describe("monthStrength (#2194)", () => {
  // today 2026-12-16: current 2026-12-01…12-16, previous 2026-11-01…11-16
  const today = "2026-12-16";
  const mod = (date: string, min = 50) => ({ date, durationS: min * 60 });
  const jr = (date: string, min: number, sport = "run") => ({ date, durationS: min * 60, sport });

  it("module sessions only: counts both months and sums training time", () => {
    const out = monthStrength({ today, module: [mod("2026-12-02"), mod("2026-12-09"), mod("2026-11-05"), mod("2026-11-20")], journal: [jr("2026-12-04", 60)] });
    // 2026-11-20 is after the same span of November → not counted
    expect(out).toEqual({ sessions: 2, prevSessions: 1, trainingMinutes: 60 + 50 + 50 });
  });

  it("a day with a journal strength activity counts once (the journal entry), time too", () => {
    const out = monthStrength({ today, module: [mod("2026-12-03", 55), mod("2026-12-10", 40)], journal: [jr("2026-12-03", 70, "strength")] });
    expect(out).toEqual({ sessions: 2, prevSessions: 0, trainingMinutes: 70 + 40 });
  });

  it("no strength in either month → null (card unchanged)", () => {
    expect(monthStrength({ today, module: [], journal: [jr("2026-12-04", 60), jr("2026-11-04", 60)] })).toBeNull();
  });

  it("month boundary in Warsaw time: a session logged 30 Nov 23:30 UTC belongs to 1 December", () => {
    const rx: StrengthPrescription = {
      id: "p1", sessionId: "s1", position: 1, exercise: "Hip thrust", catalogKey: null, repsText: "8", sets: 1, rir: "", tempo: "",
      restText: "", loadText: "", coachComment: "", videoUrl: "", optional: false,
    };
    const log: StrengthExerciseLog = {
      id: "l1", prescriptionId: "p1", athleteId: "a", status: "done", substitute: "", athleteNote: "", coachReply: "",
      loggedAt: "2026-11-30T23:30:00Z",
      sets: [{ id: "x", exerciseLogId: "l1", setNo: 1, side: null, repsDone: 8, distanceM: null, loadKg: 40, rir: 2, done: true }],
    };
    const module = strengthLoadActivities([{ session: { plannedOn: null }, items: [{ prescription: rx, log }] }]);
    expect(module[0]?.date).toBe("2026-12-01");
    expect(monthStrength({ today, module, journal: [] })).toMatchObject({ sessions: 1, prevSessions: 0 });
  });

  it("ignores rows without a positive duration", () => {
    expect(monthStrength({ today, module: [mod("2026-12-02", 0)], journal: [jr("2026-12-02", Number.NaN, "strength")] })).toBeNull();
  });
});

describe("open day", () => {
  it("today's half-logged calories do not lower the month's average", () => {
    const today = "2026-12-23";
    const days = Array.from({ length: 60 }, (_, i) => ({ day: addDays(today, -i), intakeKcal: i === 0 ? 400 : 2400 }));
    expect(monthDeltas({ days, runs: [], today }).find((d) => d.key === "kcal")).toMatchObject({ current: 2400, diff: 0 });
  });
});

describe("rounding", () => {
  it("shows the same month total as the year screen when the sum ends in 5", () => {
    const runs = [...Array.from({ length: 10 }, (_, i) => run(addDays("2026-11-01", i), 10)), ...[12.1, 20.7, 20.35, 10.4, 8.35, 8.35].map((km, i) => run(addDays("2026-12-01", i), km))];
    expect(monthDeltas({ days: [], runs, today: "2026-12-20" }).find((d) => d.key === "runKm")!.current).toBe(80.3);
  });
});
