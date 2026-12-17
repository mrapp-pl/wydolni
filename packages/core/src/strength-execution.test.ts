import { describe, expect, it } from "vitest";
import type { StrengthExerciseLog, StrengthPrescription, StrengthSetLog } from "./strength";
import {
  awaitsReply, countAwaitingReply, executionRows, isNoteUnseen, lighterWeeks, markNotesSeen, noteFingerprint, parseCoachSeenNotes, tonnageByWeek, weekExecutionSummary, weekStripUnit,
  type ProgramWeekInput, type ProgramWeekVolume,
} from "./strength-execution";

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

describe("isNoteUnseen", () => {
  const note = log("a", [], { athleteNote: "kolano" });
  it("is true for a waiting note the coach has not opened", () => {
    expect(isNoteUnseen(note, {})).toBe(true);
    expect(isNoteUnseen(null, {})).toBe(false);
    expect(isNoteUnseen(log("b", []), {})).toBe(false);
  });
  it("is false once seen or replied, and true again after the athlete edits the note", () => {
    const seen = markNotesSeen({}, [note]);
    expect(isNoteUnseen(note, seen)).toBe(false);
    expect(isNoteUnseen({ ...note, coachReply: "ok" }, {})).toBe(false);
    expect(isNoteUnseen({ ...note, athleteNote: "kolano i biodro" }, seen)).toBe(true);
  });
});

describe("parseCoachSeenNotes", () => {
  it("round-trips a stored map", () => {
    const seen = markNotesSeen({}, [log("a", [], { athleteNote: "kolano" })]);
    expect(parseCoachSeenNotes(JSON.stringify(seen))).toEqual(seen);
  });
  it("drops anything malformed", () => {
    expect(parseCoachSeenNotes(null)).toEqual({});
    expect(parseCoachSeenNotes("")).toEqual({});
    expect(parseCoachSeenNotes("{oops")).toEqual({});
    expect(parseCoachSeenNotes("[1,2]")).toEqual({});
    expect(parseCoachSeenNotes("null")).toEqual({});
    expect(parseCoachSeenNotes(JSON.stringify({ a: "1-x", b: 2, c: null }))).toEqual({ a: "1-x" });
  });
});

describe("tonnageByWeek, weekStripUnit, lighterWeeks", () => {
  const week = (n: number, load: string, doneSets: number): ProgramWeekInput => {
    const p = rx(`p${n}`, { repsText: "10", sets: 2, loadText: load });
    const sets = Array.from({ length: doneSets }, (_, i) => set(i + 1));
    return { week: n, sessions: [{ items: [{ prescription: p, log: doneSets > 0 ? log(`p${n}`, sets) : null }] }] };
  };
  it("returns planned and done per week, sorted, from the week summary", () => {
    const r = tonnageByWeek([week(2, "50kg", 0), week(1, "40kg", 2)]);
    expect(r.map((w) => w.week)).toEqual([1, 2]);
    expect(r[0]!.planned).toMatchObject({ sets: 2, tonnageKg: 800 });
    expect(r[0]!.done).toMatchObject({ sets: 2, tonnageKg: 800 });
    expect(r[1]!.done.sets).toBe(0);
  });
  it("a bodyweight program shows sets, a loaded one kg", () => {
    expect(weekStripUnit(tonnageByWeek([week(1, "-", 1), week(2, "", 0)]))).toBe("sets");
    expect(tonnageByWeek([week(1, "-", 1)])[0]!.planned.sets).toBe(2);
    expect(weekStripUnit(tonnageByWeek([week(1, "-", 1), week(2, "20kg", 0)]))).toBe("kg");
    expect(weekStripUnit([])).toBe("sets");
  });
  it("flags weeks planned at most 70% of the previous one", () => {
    const vol = (kg: number): ProgramWeekVolume => ({ week: 1, planned: { sets: 1, reps: 1, distanceM: 0, tonnageKg: kg }, done: { sets: 0, reps: 0, distanceM: 0, tonnageKg: 0 } });
    expect(lighterWeeks([vol(1000), vol(700), vol(701), vol(400)])).toEqual([null, 30, null, 43]);
    expect(lighterWeeks([vol(100)])).toEqual([null]); // first week
    expect(lighterWeeks([vol(0), vol(10), vol(2)])).toEqual([null, null, 80]); // after a 0 kg week
    expect(lighterWeeks([vol(1000), vol(0)])).toEqual([null, 100]);
    expect(lighterWeeks([])).toEqual([]);
  });
});
