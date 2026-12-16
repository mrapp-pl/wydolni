import { describe, expect, it } from "vitest";
import type { StrengthExerciseLog, StrengthPrescription, StrengthSetLog } from "./strength";
import { awaitsReply, countAwaitingReply, executionRows, LIGHTER_WEEK_MAX_RATIO, lighterWeeks, markNotesSeen, noteFingerprint, tonnageByWeek, weekExecutionSummary } from "./strength-execution";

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

describe("tonnageByWeek (#2225)", () => {
  it("one row per program week, the same numbers as the week summary", () => {
    const w1 = { session: { week: 1 }, items: [{ prescription: rx("a"), log: log("a", [set(1, { repsDone: 10, loadKg: 40 }), set(2, { repsDone: 10, loadKg: 40 })]) }] };
    const w3 = { session: { week: 3 }, items: [{ prescription: rx("c", { loadText: "-" }), log: null }] };
    const w2a = { session: { week: 2 }, items: [{ prescription: rx("b", { loadText: "50kg" }), log: log("b", [set(1, { repsDone: 8, loadKg: 50 })]) }] };
    const w2b = { session: { week: 2 }, items: [{ prescription: rx("d"), log: null }] };
    const rows = tonnageByWeek([w3, w2a, w1, w2b]);
    expect(rows.map((r) => r.week)).toEqual([1, 2, 3]);
    expect(rows[0]).toEqual({ week: 1, plannedKg: 800, doneKg: 800 });
    expect(rows[1]).toEqual({ week: 2, plannedKg: 2 * 10 * 50 + 2 * 10 * 40, doneKg: 8 * 50 });
    expect(rows[1]!.doneKg).toBe(weekExecutionSummary([w2a, w2b]).done.tonnageKg);
    expect(rows[2]).toEqual({ week: 3, plannedKg: 0, doneKg: 0 });
    expect(tonnageByWeek([])).toEqual([]);
  });
});

describe("countAwaitingReply", () => {
  const done = log("a", [set(1)]);
  const note = log("b", [set(1)], { athleteNote: "bolało kolano" });
  const skipped = log("c", [], { status: "skipped", athleteNote: "Pominięto: ból" });
  const replied = log("d", [set(1)], { athleteNote: "za ciężko", coachReply: "zmniejsz o 5 kg" });
  const blank = log("e", [set(1)], { athleteNote: "   " });

  it("counts notes and skip reasons without a reply, ignores done, replied and blank", () => {
    expect(countAwaitingReply([done, note, skipped, replied, blank, null])).toBe(2);
    expect(countAwaitingReply([])).toBe(0);
  });

  it("a reply removes the item from the count", () => {
    expect(countAwaitingReply([note])).toBe(1);
    expect(countAwaitingReply([{ ...note, coachReply: "ok" }])).toBe(0);
  });

  it("seen notes are hidden until the athlete edits the note", () => {
    const seen = markNotesSeen({}, [note, skipped, done, replied]);
    expect(Object.keys(seen).sort()).toEqual([note.id, skipped.id].sort());
    expect(countAwaitingReply([note, skipped], seen)).toBe(0);
    expect(countAwaitingReply([{ ...note, athleteNote: "bolało kolano i biodro" }, skipped], seen)).toBe(1);
  });

  it("fingerprint ignores surrounding whitespace but not content", () => {
    expect(noteFingerprint({ athleteNote: " abc " })).toBe(noteFingerprint({ athleteNote: "abc" }));
    expect(noteFingerprint({ athleteNote: "abc" })).not.toBe(noteFingerprint({ athleteNote: "abd" }));
  });

  it("markNotesSeen does not mutate its input", () => {
    const seen = Object.freeze({});
    expect(markNotesSeen(seen, [note])).not.toBe(seen);
    expect(Object.keys(seen)).toHaveLength(0);
  });
});

describe("lighterWeeks (#2228)", () => {
  const w = (...planned: number[]) => planned.map((plannedKg, i) => ({ week: i + 1, plannedKg, doneKg: 0 }));

  it("flags a week at most 70 % of the previous one, with the drop in whole percent", () => {
    expect(LIGHTER_WEEK_MAX_RATIO).toBe(0.7);
    expect([...lighterWeeks(w(8000, 8200, 3000))]).toEqual([[3, 63]]);
  });

  it("threshold edge: 700 of 1000 kg is lighter (−30 %), 701 kg is not", () => {
    expect([...lighterWeeks(w(1000, 700))]).toEqual([[2, 30]]);
    expect([...lighterWeeks(w(1000, 701))]).toEqual([]);
    expect([...lighterWeeks(w(3200, 2240))]).toEqual([[2, 30]]); // 70 % exactly, not lost to floating point
  });

  it("the first week is never flagged; the week after a lighter one compares with that lighter week", () => {
    expect(lighterWeeks(w(500)).size).toBe(0);
    expect([...lighterWeeks(w(8000, 4000, 8000, 2000))]).toEqual([[2, 50], [4, 75]]);
  });

  it("zero weeks: neither a 0-kg week nor the week after it is flagged", () => {
    expect([...lighterWeeks(w(8000, 0, 2000, 1000))]).toEqual([[4, 50]]);
    expect(lighterWeeks([]).size).toBe(0);
  });
});
