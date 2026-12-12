import { describe, expect, it } from "vitest";
import {
  comparePlanVsDone, doneVolume, lastTime, plannedSets, plannedVolume, progressPrescription,
  type StrengthExerciseLog, type StrengthPrescription, type StrengthSetLog,
} from "./strength";

function rx(over: Partial<StrengthPrescription> = {}): StrengthPrescription {
  return {
    id: "p1", sessionId: "s1", position: 1, exercise: "hip thrust", catalogKey: null, repsText: "10", sets: 3, rir: "rir2",
    tempo: "2011", restText: "150s", loadText: "40kg", coachComment: "", videoUrl: "", optional: false, ...over,
  };
}
function set(over: Partial<StrengthSetLog> = {}): StrengthSetLog {
  return { id: "x", exerciseLogId: "l1", setNo: 1, side: null, repsDone: null, distanceM: null, loadKg: null, rir: null, done: true, ...over };
}
function log(sets: StrengthSetLog[], over: Partial<StrengthExerciseLog> = {}): StrengthExerciseLog {
  return { id: "l1", prescriptionId: "p1", athleteId: "a", status: "done", substitute: "", athleteNote: "", coachReply: "", loggedAt: "2026-12-01T10:00:00Z", sets, ...over };
}

describe("plannedSets", () => {
  it("expands sets and sides", () => {
    expect(plannedSets(rx())).toHaveLength(3);
    const uni = plannedSets(rx({ repsText: "8+6", sets: 2, loadText: "2x8kg" }));
    expect(uni.map((p) => [p.side, p.reps, p.loadKg])).toEqual([["left", 8, 16], ["right", 6, 16], ["left", 8, 16], ["right", 6, 16]]);
    expect(plannedSets(rx({ repsText: "20m+20m", sets: 1 })).map((p) => p.distanceM)).toEqual([20, 20]);
    expect(plannedSets(rx({ sets: null }))).toEqual([]);
  });
});

describe("comparePlanVsDone", () => {
  it("pending without a log, skipped and substituted pass through", () => {
    expect(comparePlanVsDone(rx(), null).status).toBe("pending");
    expect(comparePlanVsDone(rx(), log([], { status: "skipped" })).status).toBe("skipped");
    expect(comparePlanVsDone(rx(), log([set()], { status: "substituted", substitute: "leg press" })).status).toBe("substituted");
  });
  it("one tap per set = as planned", () => {
    const r = comparePlanVsDone(rx(), log([set({ setNo: 1 }), set({ setNo: 2 }), set({ setNo: 3 })]));
    expect(r).toMatchObject({ status: "as_planned", plannedSets: 3, doneSets: 3, differences: [] });
  });
  it("reports what changed", () => {
    const r = comparePlanVsDone(rx(), log([set({ repsDone: 8, loadKg: 35, rir: 0 }), set(), set()]));
    expect(r.status).toBe("changed");
    expect(r.differences.sort()).toEqual(["load", "reps", "rir"]);
    expect(comparePlanVsDone(rx(), log([set(), set()], { status: "partial" })).differences).toEqual(["sets"]);
  });
  it("treats a log with only a note and no ticked set as not started", () => {
    expect(comparePlanVsDone(rx(), log([], { athleteNote: "40kg" })).status).toBe("pending");
    expect(comparePlanVsDone(rx(), log([set({ done: false })])).status).toBe("pending");
  });
  it("same values as planned are not a change", () => {
    expect(comparePlanVsDone(rx(), log([set({ repsDone: 10, loadKg: 40, rir: 2 }), set(), set()])).status).toBe("as_planned");
  });
  it("matches sides for unilateral work", () => {
    const r = rx({ repsText: "8+8", sets: 1, loadText: "20kg" });
    expect(comparePlanVsDone(r, log([set({ side: "left" }), set({ side: "right", repsDone: 7 })])).differences).toEqual(["reps"]);
  });
});

describe("volume", () => {
  it("plans sets, reps and tonnage; unknown load adds no tonnage", () => {
    expect(plannedVolume([rx()])).toEqual({ sets: 3, reps: 30, distanceM: 0, tonnageKg: 1200 });
    expect(plannedVolume([rx({ loadText: "mc" })]).tonnageKg).toBe(0);
    expect(plannedVolume([rx({ repsText: "8+8", sets: 2, loadText: "10kg" })])).toEqual({ sets: 4, reps: 32, distanceM: 0, tonnageKg: 320 });
    expect(plannedVolume([rx({ repsText: "20m", sets: 2, loadText: "2x16kg" })])).toMatchObject({ sets: 2, reps: 0, distanceM: 40 });
  });
  it("counts only ticked sets, with the plan as fallback", () => {
    const logs = [log([set({ repsDone: 8, loadKg: 50 }), set(), set({ done: false })])];
    expect(doneVolume([rx()], logs)).toEqual({ sets: 2, reps: 18, distanceM: 0, tonnageKg: 400 + 400 });
    expect(doneVolume([rx()], [log([set()], { status: "skipped" })]).sets).toBe(0);
  });
});

describe("lastTime", () => {
  const hist = (loggedAt: string, load: number, reps: number, over: Partial<StrengthExerciseLog> = {}) => ({
    exercise: "Hip thrust", catalogKey: null, log: log([set({ loadKg: load - 10, repsDone: 12 }), set({ loadKg: load, repsDone: reps })], { loggedAt, ...over }),
  });
  it("returns the latest log's heaviest set", () => {
    const h = [hist("2026-11-01T10:00:00Z", 30, 12), hist("2026-11-20T10:00:00Z", 40, 10), hist("2026-11-27T10:00:00Z", 50, 5, { status: "skipped" })];
    expect(lastTime({ exercise: "hip thrust", catalogKey: null }, h)).toEqual({ loggedAt: "2026-11-20T10:00:00Z", loadKg: 40, reps: 10 });
    expect(lastTime({ exercise: "hip thrust", catalogKey: null }, h, "2026-11-20T10:00:00Z")?.loadKg).toBe(30);
    expect(lastTime({ exercise: "przysiad", catalogKey: null }, h)).toBeNull();
  });
});

describe("progressPrescription", () => {
  it("adds reps up to the cap and kg", () => {
    expect(progressPrescription({ repsText: "8", loadText: "30kg" }, { addReps: 1, addKg: 2.5 })).toEqual({ repsText: "9", loadText: "32,5kg" });
    expect(progressPrescription({ repsText: "12", loadText: "30kg" }, { addReps: 2, repsCap: 12 }).repsText).toBe("12");
    expect(progressPrescription({ repsText: "8+8", loadText: "2x8kg" }, { addReps: 1, addKg: 1 })).toEqual({ repsText: "9+9", loadText: "2x9kg" });
  });
  it("leaves unparsable, distance, bodyweight and empty text alone", () => {
    const same = { repsText: "20m+20m", loadText: "-" };
    expect(progressPrescription(same, { addReps: 1, addKg: 5 })).toEqual(same);
    expect(progressPrescription({ repsText: "do upadku", loadText: "mc" }, { addReps: 1, addKg: 5 })).toEqual({ repsText: "do upadku", loadText: "mc" });
  });
});
