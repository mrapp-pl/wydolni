import { describe, expect, it } from "vitest";
import type { StrengthExerciseLog, StrengthPrescription, StrengthSetLog } from "./strength";
import { strengthMissedTwice, strengthWeekLine, type StrengthWeekSession } from "./strength-week";
import { weekObservations } from "./week-observations";

function rx(id: string, over: Partial<StrengthPrescription> = {}): StrengthPrescription {
  return {
    id, sessionId: "s", position: 1, exercise: "hip thrust", catalogKey: null, repsText: "10", sets: 2, rir: "rir2",
    tempo: "", restText: "", loadText: "", coachComment: "", videoUrl: "", optional: false, ...over,
  };
}
const set = (setNo: number): StrengthSetLog => ({ id: `x${setNo}`, exerciseLogId: "l", setNo, side: null, repsDone: null, distanceM: null, loadKg: null, rir: null, done: true });
function log(prescriptionId: string, status: StrengthExerciseLog["status"], sets: StrengthSetLog[]): StrengthExerciseLog {
  return { id: `l-${prescriptionId}`, prescriptionId, athleteId: "a", status, substitute: "", athleteNote: "", coachReply: "", loggedAt: "2026-12-01T10:00:00Z", sets };
}
/** A session with two exercises: `done` finishes both, `half` ticks one and skips the other, `none` logs nothing. */
function session(plannedOn: string | null, kind: "done" | "half" | "skipped" | "none"): StrengthWeekSession {
  const a = rx(`${plannedOn}-a`);
  const b = rx(`${plannedOn}-b`);
  const logA = kind === "none" ? null : log(a.id, kind === "skipped" ? "skipped" : "done", kind === "skipped" ? [] : [set(1), set(2)]);
  const logB = kind === "done" ? log(b.id, "done", [set(1), set(2)]) : kind === "half" ? log(b.id, "partial", [set(1)]) : kind === "skipped" ? log(b.id, "skipped", []) : null;
  return { session: { plannedOn }, items: [{ prescription: a, log: logA }, { prescription: b, log: logB }] };
}

describe("strengthWeekLine", () => {
  const week = "2026-12-07"; // Monday
  it("counts sessions dated in the week, finished sessions, done sets and skipped exercises", () => {
    const sessions = [session("2026-12-08", "done"), session("2026-12-10", "half"), session("2026-12-13", "skipped"), session("2026-12-14", "done"), session(null, "done")];
    expect(strengthWeekLine(sessions, week)).toEqual({ planned: 3, done: 2, sets: 7, skipped: 2 });
  });

  it("is null for a week without dated sessions", () => {
    expect(strengthWeekLine([session(null, "done"), session("2026-12-14", "done")], week)).toBeNull();
    expect(strengthWeekLine([], week)).toBeNull();
  });

  it("a planned session with nothing logged counts as planned, not done", () => {
    expect(strengthWeekLine([session("2026-12-09", "none")], week)).toEqual({ planned: 1, done: 0, sets: 0, skipped: 0 });
  });
});

describe("strengthMissedTwice", () => {
  const today = "2026-12-16"; // Wednesday; finished weeks start 7.12 and 30.11
  it("true when both finished weeks have fewer finished sessions than planned", () => {
    expect(strengthMissedTwice([session("2026-12-01", "half"), session("2026-12-03", "done"), session("2026-12-09", "none")], today)).toBe(true);
  });

  it("false after one missed week, a fully done week or a week without a plan", () => {
    expect(strengthMissedTwice([session("2026-12-01", "done"), session("2026-12-09", "none")], today)).toBe(false);
    expect(strengthMissedTwice([session("2026-12-09", "none")], today)).toBe(false);
    expect(strengthMissedTwice([session("2026-11-24", "none"), session("2026-12-09", "none")], today)).toBe(false);
  });

  it("ignores the current week", () => {
    expect(strengthMissedTwice([session("2026-12-01", "none"), session("2026-12-09", "done"), session("2026-12-15", "none")], today)).toBe(false);
  });
});

describe("weekObservations — STRENGTH_MISSED", () => {
  it("fires only when the flag is true and data is not thin", () => {
    expect(weekObservations({ loggedDays: 4, strengthMissedTwice: true }).map((o) => o.rule)).toEqual(["STRENGTH_MISSED"]);
    expect(weekObservations({ loggedDays: 4, strengthMissedTwice: false })).toEqual([]);
    expect(weekObservations({ loggedDays: 1, strengthMissedTwice: true })).toEqual([]);
  });
});
