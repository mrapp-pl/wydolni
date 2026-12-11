import { describe, expect, it } from "vitest";
import type { StrengthExerciseLog, StrengthPrescription, StrengthSetLog } from "./strength";
import { awaitsReply, executionRows, weekExecutionSummary } from "./strength-execution";

function rx(id: string, over: Partial<StrengthPrescription> = {}): StrengthPrescription {
  return {
    id, sessionId: "s1", position: 1, exercise: "hip thrust", catalogKey: null, repsText: "10", sets: 2, rir: "rir2",
    tempo: "2011", restText: "150s", loadText: "40kg", coachComment: "", videoUrl: "", optional: false, ...over,
  };
}
function set(no: number, over: Partial<StrengthSetLog> = {}): StrengthSetLog {
  return { id: `x${no}`, exerciseLogId: "l", setNo: no, side: null, repsDone: null, distanceM: null, loadKg: null, rir: null, done: true, ...over };
}
function log(prescriptionId: string, sets: StrengthSetLog[], over: Partial<StrengthExerciseLog> = {}): StrengthExerciseLog {
  return { id: `l-${prescriptionId}`, prescriptionId, athleteId: "a", status: "done", substitute: "", athleteNote: "", coachReply: "", loggedAt: "2026-12-01T10:00:00Z", sets, ...over };
}

describe("awaitsReply", () => {
  it("needs a note and no reply", () => {
    expect(awaitsReply(null)).toBe(false);
    expect(awaitsReply(log("p", [], { athleteNote: "  " }))).toBe(false);
    expect(awaitsReply(log("p", [], { athleteNote: "bolało kolano" }))).toBe(true);
    expect(awaitsReply(log("p", [], { athleteNote: "bolało kolano", coachReply: "ok, zmniejsz ciężar" }))).toBe(false);
  });
});

describe("executionRows", () => {
  it("tones: pending, as planned (ok), changed, skipped", () => {
    const items = [
      { prescription: rx("a"), log: null },
      { prescription: rx("b"), log: log("b", [set(1), set(2)]) },
      { prescription: rx("c"), log: log("c", [set(1, { loadKg: 35 }), set(2)]) },
      { prescription: rx("d"), log: log("d", [], { status: "skipped" }) },
      { prescription: rx("e"), log: log("e", [], { status: "substituted", substitute: "wypychanie na suwnicy" }) },
    ];
    expect(executionRows(items).map((r) => r.tone)).toEqual(["pending", "ok", "changed", "skipped", "changed"]);
    expect(executionRows(items)[2]?.comparison.differences).toEqual(["load"]);
  });
});

describe("weekExecutionSummary", () => {
  const a = rx("a");
  const b = rx("b", { repsText: "8+8", sets: 1, loadText: "-" });
  const logA = log("a", [set(1), set(2, { repsDone: 8, loadKg: 40 })], { athleteNote: "ciężko" });
  const sessions = [
    { items: [{ prescription: a, log: logA }, { prescription: b, log: log("b", [], { status: "skipped" }) }] },
    { items: [{ prescription: rx("c"), log: null }] },
  ];
  it("counts sessions, replies and volume from the ticked sets", () => {
    const s = weekExecutionSummary(sessions);
    expect(s.sessions).toBe(2);
    expect(s.sessionsDone).toBe(1); // session 1: done + skipped = finished; session 2 untouched
    expect(s.awaitingReply).toBe(1);
    expect(s.skipped).toBe(1);
    expect(s.planned.sets).toBe(2 + 2 + 2);
    expect(s.done.sets).toBe(2);
    expect(s.done.tonnageKg).toBe(10 * 40 + 8 * 40);
    expect(s.planned.tonnageKg).toBe(4 * 10 * 40);
  });
  it("empty week", () => {
    expect(weekExecutionSummary([])).toMatchObject({ sessions: 0, sessionsDone: 0, awaitingReply: 0 });
  });
});
