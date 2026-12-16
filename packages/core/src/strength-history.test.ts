import { describe, expect, it } from "vitest";
import type { ExerciseHistoryEntry, StrengthExerciseLog, StrengthSetLog } from "./strength";
import { estimatedOneRepMax, exerciseHistory, formatKgChange, historyBars, loadStep, normalizeExerciseName, oneRepMaxTrend, sameExercise, suggestNextLoad, weeklyDoneSets } from "./strength-history";

function set(over: Partial<StrengthSetLog> = {}): StrengthSetLog {
  return { id: "x", exerciseLogId: "l", setNo: 1, side: null, repsDone: null, distanceM: null, loadKg: null, rir: null, done: true, ...over };
}
function entry(sets: StrengthSetLog[], at: string, over: Partial<ExerciseHistoryEntry> = {}, status: StrengthExerciseLog["status"] = "done"): ExerciseHistoryEntry {
  return {
    exercise: "Hip thrust", catalogKey: null, ...over,
    log: { id: at, prescriptionId: "p", athleteId: "a", status, substitute: "", athleteNote: "", coachReply: "", loggedAt: at, sets },
  };
}
const T = { exercise: "hip thrust", catalogKey: null };

describe("exerciseHistory", () => {
  it("builds a dated series, oldest first, from ticked sets", () => {
    const h = exerciseHistory([
      entry([set({ repsDone: 10, loadKg: 50, rir: 2 }), set({ setNo: 2, repsDone: 8, loadKg: 55, rir: 1 }), set({ setNo: 3, done: false, repsDone: 5, loadKg: 99 })], "2026-12-08T10:00:00Z"),
      entry([set({ repsDone: 10, loadKg: 45, rir: 3 })], "2026-12-01T10:00:00Z"),
    ], T);
    expect(h.map((p) => p.loggedAt)).toEqual(["2026-12-01T10:00:00Z", "2026-12-08T10:00:00Z"]);
    expect(h[1]).toMatchObject({ topLoadKg: 55, repsAtTop: 8, rirAtTop: 1, totalReps: 18, tonnageKg: 940, sets: 2, avgRir: 1.5 });
  });
  it("handles unilateral 8+8 (total load) and distance 20m+20m without load", () => {
    const uni = exerciseHistory([entry([set({ side: "left", repsDone: 8, loadKg: 16 }), set({ side: "right", repsDone: 8, loadKg: 16 })], "2026-12-01T10:00:00Z", { exercise: "Split squat" })], { exercise: "split squat", catalogKey: null });
    expect(uni[0]).toMatchObject({ topLoadKg: 16, totalReps: 16, tonnageKg: 256 });
    const walk = exerciseHistory([entry([set({ distanceM: 20 }), set({ setNo: 2, distanceM: 20 })], "2026-12-01T10:00:00Z", { exercise: "spacer farmera" })], { exercise: "spacer farmera", catalogKey: null });
    expect(walk[0]).toMatchObject({ topLoadKg: null, repsAtTop: null, totalReps: 0, tonnageKg: 0, sets: 2, avgRir: null });
  });
  it("skips skipped, substituted and empty logs", () => {
    expect(exerciseHistory([entry([set({ loadKg: 50 })], "2026-12-01T10:00:00Z", {}, "skipped"), entry([set({ loadKg: 50 })], "2026-12-02T10:00:00Z", {}, "substituted"), entry([set({ done: false })], "2026-12-03T10:00:00Z")], T)).toEqual([]);
  });
  it("matches by catalog key first, then by normalized name", () => {
    const es = [entry([set({ repsDone: 5, loadKg: 60 })], "2026-12-01T10:00:00Z", { exercise: "Przysiad", catalogKey: "squat" })];
    expect(exerciseHistory(es, { exercise: "Squat (inne słowa)", catalogKey: "squat" })).toHaveLength(1);
    expect(exerciseHistory(es, { exercise: "Przysiad", catalogKey: "deadlift" })).toHaveLength(0);
    expect(exerciseHistory(es, { exercise: "  PRZYSIAD ", catalogKey: null })).toHaveLength(1);
  });
});

describe("names", () => {
  it("normalizes diacritics, case and spaces", () => {
    expect(normalizeExerciseName("  Wiosłowanie  Łódką ")).toBe("wioslowanie lodka");
    expect(sameExercise({ exercise: "Spacer farmera", catalogKey: null }, { exercise: "spacer  FARMERA", catalogKey: null })).toBe(true);
  });
});

describe("suggestNextLoad", () => {
  const point = (over: Partial<ReturnType<typeof exerciseHistory>[number]>) => ({ loggedAt: "2026-12-08T10:00:00Z", topLoadKg: 40, repsAtTop: 10, rirAtTop: null, totalReps: 30, tonnageKg: 1200, sets: 3, avgRir: 2, ...over });
  it("has no suggestion without a load in history", () => {
    expect(suggestNextLoad({ repsText: "10", rir: "rir2" }, [])).toEqual({ reason: "no_history", loadKg: null, basedOnKg: null });
    expect(suggestNextLoad({ repsText: "10", rir: "rir2" }, [point({ topLoadKg: null })]).reason).toBe("no_history");
  });
  it("adds a step when reps reached and RIR is 2+ above the plan", () => {
    expect(suggestNextLoad({ repsText: "10", rir: "rir1" }, [point({ avgRir: 3 })])).toEqual({ reason: "easier_than_planned", loadKg: 42.5, basedOnKg: 40 });
    expect(suggestNextLoad({ repsText: "12", rir: "rir2" }, [point({ topLoadKg: 10, repsAtTop: 12, avgRir: 4 })]).loadKg).toBe(11);
  });
  it("keeps the load when about right, reps missed or much harder", () => {
    expect(suggestNextLoad({ repsText: "10", rir: "rir2" }, [point({ avgRir: 2.5 })]).reason).toBe("as_planned");
    expect(suggestNextLoad({ repsText: "10", rir: "rir2" }, [point({ repsAtTop: 8, avgRir: 4 })])).toEqual({ reason: "reps_missed", loadKg: 40, basedOnKg: 40 });
    expect(suggestNextLoad({ repsText: "10", rir: "rir3" }, [point({ avgRir: 1 })]).reason).toBe("harder_than_planned");
  });
  it("uses the weaker side of 8+6 and holds without a prescribed RIR", () => {
    expect(suggestNextLoad({ repsText: "8+6", rir: "rir1" }, [point({ repsAtTop: 6, avgRir: 3 })]).loadKg).toBe(42.5);
    expect(suggestNextLoad({ repsText: "8+6", rir: "rir1" }, [point({ repsAtTop: 5, avgRir: 3 })]).reason).toBe("reps_missed");
    expect(suggestNextLoad({ repsText: "10", rir: "" }, [point({ avgRir: 4 })]).reason).toBe("as_planned");
  });
  it("uses the latest point that has a load", () => {
    expect(suggestNextLoad({ repsText: "10", rir: "rir2" }, [point({ topLoadKg: 30 }), point({ topLoadKg: null })]).basedOnKg).toBe(30);
    expect(loadStep(19.5)).toBe(1);
    expect(loadStep(20)).toBe(2.5);
  });
});

describe("historyBars", () => {
  const p = (loggedAt: string, topLoadKg: number | null, repsAtTop: number | null = 10) => ({ loggedAt, topLoadKg, repsAtTop, rirAtTop: null, totalReps: 30, tonnageKg: 0, sets: 3, avgRir: 2 });
  it("is empty without history or loads", () => {
    expect(historyBars([])).toEqual([]);
    expect(historyBars([p("2026-12-01T10:00:00Z", null)])).toEqual([]);
  });
  it("scales to the tallest bar with a floor of 20 %", () => {
    const bars = historyBars([p("2026-12-01T10:00:00Z", 10), p("2026-12-04T10:00:00Z", 40), p("2026-12-08T10:00:00Z", 30)]);
    expect(bars.map((b) => b.heightPct)).toEqual([25, 100, 75]);
    expect(historyBars([p("2026-12-01T10:00:00Z", 2), p("2026-12-04T10:00:00Z", 40)])[0]?.heightPct).toBe(20);
  });
  it("keeps the last six with a load, oldest first", () => {
    const pts = Array.from({ length: 8 }, (_, i) => p(`2026-12-0${i + 1}T10:00:00Z`, 20 + i));
    const bars = historyBars([...pts, p("2026-12-09T10:00:00Z", null)]);
    expect(bars).toHaveLength(6);
    expect(bars[0]?.topLoadKg).toBe(22);
    expect(bars[5]?.topLoadKg).toBe(27);
    expect(historyBars(pts.slice(0, 2).map((x) => ({ ...x, topLoadKg: 20 }))).map((b) => b.heightPct)).toEqual([100, 100]);
  });
});

describe("estimatedOneRepMax (#2149)", () => {
  it("one rep is the load itself", () => {
    expect(estimatedOneRepMax(100, 1)).toBe(100);
    expect(estimatedOneRepMax(100, 1, 0)).toBe(100);
  });
  it("Epley: load × (1 + reps/30), rounded to 0.5 kg", () => {
    expect(estimatedOneRepMax(100, 5)).toBe(116.5); // 116.67
    expect(estimatedOneRepMax(80, 8)).toBe(101.5); // 101.33
    expect(estimatedOneRepMax(60, 10)).toBe(80);
  });
  it("RIR adds the reps that were left in the tank", () => {
    expect(estimatedOneRepMax(80, 5, 3)).toBe(estimatedOneRepMax(80, 8));
    expect(estimatedOneRepMax(100, 1, 2)).toBe(110);
  });
  it("more than 12 reps-to-failure → null (too loose)", () => {
    expect(estimatedOneRepMax(50, 12)).toBe(70);
    expect(estimatedOneRepMax(50, 13)).toBeNull();
    expect(estimatedOneRepMax(50, 10, 3)).toBeNull();
  });
  it("bodyweight (no load), distance sets (no reps) and nonsense → null", () => {
    expect(estimatedOneRepMax(null, 10)).toBeNull();
    expect(estimatedOneRepMax(0, 10)).toBeNull();
    expect(estimatedOneRepMax(60, null)).toBeNull();
    expect(estimatedOneRepMax(60, 0)).toBeNull();
    expect(estimatedOneRepMax(Number.NaN, 5)).toBeNull();
  });
});

describe("oneRepMaxTrend (#2149)", () => {
  const p = (loggedAt: string, topLoadKg: number | null, repsAtTop: number | null, rirAtTop: number | null = null) =>
    ({ loggedAt, topLoadKg, repsAtTop, rirAtTop, totalReps: 0, tonnageKg: 0, sets: 3, avgRir: null });

  it("change over 6 weeks from the heaviest set of each session, even when reps change", () => {
    const trend = oneRepMaxTrend([
      p("2026-11-03T10:00:00Z", 80, 5), // 93.5 — exactly 42 days back, still in the window
      p("2026-11-10T10:00:00Z", 70, 8), // 88.5 (lighter but more reps)
      p("2026-12-08T10:00:00Z", 80, 6, 1), // 98.5 (6 reps + 1 RIR = 7 to failure)
      p("2026-12-15T10:00:00Z", 85, 5), // 99
    ]);
    expect(trend).toEqual({ latestKg: 99, latestAt: "2026-12-15T10:00:00Z", changeKg: 5.5, weeks: 6 });
    // One day later the 3 Nov point drops out and 10 Nov becomes the baseline.
    expect(oneRepMaxTrend([p("2026-11-03T10:00:00Z", 80, 5), p("2026-11-10T10:00:00Z", 70, 8), p("2026-12-16T10:00:00Z", 85, 5)])).toMatchObject({ changeKg: 10.5, weeks: 5 });
  });

  it("only points inside the last 6 weeks set the baseline", () => {
    const trend = oneRepMaxTrend([p("2026-09-01T10:00:00Z", 60, 5), p("2026-11-17T10:00:00Z", 80, 5), p("2026-12-15T10:00:00Z", 80, 5)]);
    expect(trend).toMatchObject({ changeKg: 0, weeks: 4 });
  });

  it("one point or a span under two weeks: the estimate without a change", () => {
    expect(oneRepMaxTrend([p("2026-12-15T10:00:00Z", 100, 3)])).toEqual({ latestKg: 110, latestAt: "2026-12-15T10:00:00Z", changeKg: null, weeks: null });
    expect(oneRepMaxTrend([p("2026-12-08T10:00:00Z", 100, 3), p("2026-12-15T10:00:00Z", 100, 3)])?.changeKg).toBeNull();
  });

  it("bodyweight, light per-side accessories and high-rep sets → null", () => {
    expect(oneRepMaxTrend([])).toBeNull();
    expect(oneRepMaxTrend([p("2026-12-15T10:00:00Z", null, 12)])).toBeNull();
    expect(oneRepMaxTrend([p("2026-12-15T10:00:00Z", 12, 10)])).toBeNull();
    expect(oneRepMaxTrend([p("2026-12-15T10:00:00Z", 40, 15)])).toBeNull();
  });

  it("reads the RIR of the top set from exerciseHistory", () => {
    const h = exerciseHistory([entry([set({ repsDone: 5, loadKg: 80, rir: 3 }), set({ setNo: 2, repsDone: 8, loadKg: 70, rir: 0 })], "2026-12-15T10:00:00Z")], T);
    expect(oneRepMaxTrend(h)?.latestKg).toBe(estimatedOneRepMax(80, 8));
  });
});

describe("formatKgChange", () => {
  it("signs the change with a real minus and a Polish decimal comma", () => {
    expect(formatKgChange(4)).toBe("+4\u00a0kg");
    expect(formatKgChange(-2.5)).toBe("−2,5\u00a0kg");
    expect(formatKgChange(0)).toBe("±0\u00a0kg");
  });
});

describe("weeklyDoneSets (#2214)", () => {
  const TODAY = "2026-12-16"; // Wednesday; weeks start on Monday 2026-11-09 … 2026-12-14
  const three = [set(), set({ setNo: 2 }), set({ setNo: 3 })];

  it("six Monday–Sunday weeks, newest last, empty weeks as 0", () => {
    const w = weeklyDoneSets([entry(three, "2026-12-14T17:00:00Z"), entry([set()], "2026-11-10T17:00:00Z")], T, TODAY);
    expect(w.map((x) => x.weekStart)).toEqual(["2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14"]);
    expect(w.map((x) => x.sets)).toEqual([1, 0, 0, 0, 0, 3]);
  });

  it("week boundaries use the Warsaw day: Sunday 23:30 Warsaw stays in the old week, Monday 00:30 Warsaw opens the new one", () => {
    const w = weeklyDoneSets([entry([set()], "2026-12-13T22:30:00Z"), entry([set(), set({ setNo: 2 })], "2026-12-13T23:30:00Z")], T, TODAY);
    expect(w.slice(-2).map((x) => x.sets)).toEqual([1, 2]);
  });

  it("sums sessions in a week; ignores sets not done, skipped or substituted logs and another exercise", () => {
    const w = weeklyDoneSets([
      entry([set(), set({ setNo: 2, done: false })], "2026-12-08T17:00:00Z"),
      entry([set()], "2026-12-11T17:00:00Z"),
      entry(three, "2026-12-09T17:00:00Z", {}, "skipped"),
      entry(three, "2026-12-09T17:00:00Z", {}, "substituted"),
      entry(three, "2026-12-09T17:00:00Z", { exercise: "Przysiad" }),
    ], T, TODAY);
    expect(w.at(-2)).toEqual({ weekStart: "2026-12-07", sets: 2 });
  });

  it("sets older than the window or with a broken date are left out; weeks parameter sets the length", () => {
    const w = weeklyDoneSets([entry(three, "2026-10-01T10:00:00Z"), entry(three, "nie-data")], T, TODAY, 3);
    expect(w).toEqual([{ weekStart: "2026-11-30", sets: 0 }, { weekStart: "2026-12-07", sets: 0 }, { weekStart: "2026-12-14", sets: 0 }]);
  });
});
