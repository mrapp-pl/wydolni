import { describe, expect, it } from "vitest";
import type { AdaptDay } from "./plan-adapt";
import type { StrengthExerciseLog, StrengthPrescription } from "./strength";
import { missedStrengthSession, proposeStrengthMove, sessionHasRecord, type StrengthSessionWithItems } from "./strength-adapt";

// Thu 2026-12-17 is "today" in every test; the missed session was planned on Tue 2026-12-15.
const TODAY = "2026-12-17";

function rx(id: string): StrengthPrescription {
  return {
    id, sessionId: "s", position: 1, exercise: "przysiad", catalogKey: null, repsText: "8", sets: 3, rir: "", tempo: "",
    restText: "", loadText: "", coachComment: "", videoUrl: "", optional: false,
  };
}
function log(prescriptionId: string): StrengthExerciseLog {
  return { id: `l-${prescriptionId}`, prescriptionId, athleteId: "a", status: "done", substitute: "", athleteNote: "", coachReply: "", loggedAt: "2026-12-15T10:00:00Z", sets: [] };
}
function session(id: string, plannedOn: string | null, logged = false): StrengthSessionWithItems {
  return {
    session: { id, programId: "p", week: 1, label: id.toUpperCase(), position: 1, plannedOn },
    items: [{ prescription: rx(`${id}-1`), log: logged ? log(`${id}-1`) : null }, { prescription: rx(`${id}-2`), log: null }],
  };
}
let n = 0;
function run(date: string, unit: string, extra: Partial<AdaptDay> = {}): AdaptDay {
  return { id: `r${++n}`, date, unit, distanceKm: 10, durationS: 0, kind: "run", status: "planned", ...extra };
}

describe("sessionHasRecord / missedStrengthSession", () => {
  it("one logged exercise is enough to count as done", () => {
    expect(sessionHasRecord(session("a", TODAY).items)).toBe(false);
    expect(sessionHasRecord(session("a", TODAY, true).items)).toBe(true);
  });

  it("picks the most recent unlogged dated session before today, within 7 days", () => {
    const sessions = [session("old", "2026-12-09"), session("a", "2026-12-14"), session("b", "2026-12-15"), session("c", TODAY)];
    expect(missedStrengthSession(sessions, TODAY)?.session.id).toBe("b");
    expect(missedStrengthSession([session("old", "2026-12-09")], TODAY)).toBeNull(); // 8 days ago: too old
    expect(missedStrengthSession([session("w", "2026-12-10")], TODAY)?.session.id).toBe("w"); // exactly 7 days
  });

  it("ignores sessions without a date, logged ones and empty ones", () => {
    const empty: StrengthSessionWithItems = { session: { ...session("e", "2026-12-15").session }, items: [] };
    expect(missedStrengthSession([session("u", null), session("d", "2026-12-15", true), empty], TODAY)).toBeNull();
  });
});

describe("proposeStrengthMove", () => {
  it("no missed session → no proposal", () => {
    expect(proposeStrengthMove([session("b", "2026-12-15", true)], [], TODAY)).toBeNull();
    expect(proposeStrengthMove([session("u", null)], [], TODAY)).toBeNull();
  });

  it("free today → today", () => {
    expect(proposeStrengthMove([session("b", "2026-12-15")], [], TODAY)).toEqual({ sessionId: "b", fromDate: "2026-12-15", toDate: TODAY });
  });

  it("skips the day before a key run and the key-run day itself", () => {
    // Fri 18.12 interval run → today (day before) and Fri are out; Sat 19.12 is free.
    const plan = [run("2026-12-18", "V2")];
    expect(proposeStrengthMove([session("b", "2026-12-15")], plan, TODAY)?.toDate).toBe("2026-12-19");
  });

  it("an easy run or a skipped key run does not block a day", () => {
    const plan = [run("2026-12-18", "E1"), run("2026-12-18", "D2", { status: "skipped" })];
    expect(proposeStrengthMove([session("b", "2026-12-15")], plan, TODAY)?.toDate).toBe(TODAY);
  });

  it("no back-to-back strength days: avoids days next to another planned session", () => {
    // Next session planned Fri 18.12 → today (Thu) and Sat are next to it, Fri holds it → nothing in 3 days.
    expect(proposeStrengthMove([session("b", "2026-12-15"), session("c", "2026-12-18")], [], TODAY)).toBeNull();
    // Next session on Sun 20.12 → today is fine.
    expect(proposeStrengthMove([session("b", "2026-12-15"), session("c", "2026-12-20")], [], TODAY)?.toDate).toBe(TODAY);
  });

  it("a session done yesterday blocks today; one missed yesterday does not", () => {
    const doneYesterday = [session("b", "2026-12-15"), session("y", "2026-12-16", true)];
    expect(proposeStrengthMove(doneYesterday, [], TODAY)?.toDate).toBe("2026-12-18");
    // Two missed: the most recent (yesterday) is proposed; the older missed one does not block anything.
    const twoMissed = [session("b", "2026-12-15"), session("y", "2026-12-16")];
    expect(proposeStrengthMove(twoMissed, [], TODAY)).toEqual({ sessionId: "y", fromDate: "2026-12-16", toDate: TODAY });
  });

  it("no free day in the next three days → null", () => {
    const plan = [run("2026-12-18", "V2"), run("2026-12-20", "D2")];
    // Thu: day before Fri key run; Fri: key run; Sat: day before Sun long run.
    expect(proposeStrengthMove([session("b", "2026-12-15")], plan, TODAY)).toBeNull();
  });

  it("a race counts as a key day", () => {
    const plan = [run("2026-12-18", "E1", { kind: "race" })];
    expect(proposeStrengthMove([session("b", "2026-12-15")], plan, TODAY)?.toDate).toBe("2026-12-19");
  });
});
