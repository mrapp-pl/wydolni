import { describe, expect, it } from "vitest";
import type { StrengthExerciseLog, StrengthPrescription, StrengthSession, StrengthSetLog } from "./strength";
import { isAsPlanned, pickSession, restAfterSlot, sessionProgress, sessionTodayState, setSlots, slotLog, statusFromSets, strengthPlanToOpen } from "./strength-session";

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
function session(id: string, week: number, position: number, plannedOn: string | null = null): StrengthSession {
  return { id, programId: "prog", week, label: String.fromCharCode(64 + position), position, plannedOn };
}

describe("setSlots", () => {
  it("one slot per set for bilateral work", () => {
    expect(setSlots(rx()).map((s) => [s.setNo, s.side])).toEqual([[1, null], [2, null], [3, null]]);
  });
  it("left then right per set for unilateral work", () => {
    expect(setSlots(rx({ repsText: "8+8", sets: 2 })).map((s) => [s.setNo, s.side])).toEqual([
      [1, "left"], [1, "right"], [2, "left"], [2, "right"],
    ]);
  });
  it("carries planned reps, distance and load", () => {
    const [first] = setSlots(rx({ repsText: "20m+20m", sets: 1, loadText: "2x8kg" }));
    expect(first?.planned).toMatchObject({ distanceM: 20, loadKg: 16, reps: null });
  });
  it("no slots without a readable set count", () => {
    expect(setSlots(rx({ sets: null }))).toEqual([]);
  });
});

describe("slotLog", () => {
  it("finds the log of a slot by set number and side", () => {
    const l = log([set({ setNo: 1, side: "left", loadKg: 20 }), set({ setNo: 1, side: "right", loadKg: 22 })]);
    expect(slotLog(l, { setNo: 1, side: "right" })?.loadKg).toBe(22);
    expect(slotLog(l, { setNo: 2, side: "left" })).toBeNull();
    expect(slotLog(null, { setNo: 1, side: null })).toBeNull();
  });
});

describe("statusFromSets", () => {
  it("null before any ticked set", () => {
    expect(statusFromSets(rx(), [])).toBeNull();
    expect(statusFromSets(rx(), [set({ done: false })])).toBeNull();
  });
  it("partial until every slot is ticked, then done", () => {
    expect(statusFromSets(rx(), [set({ setNo: 1 }), set({ setNo: 2 })])).toBe("partial");
    expect(statusFromSets(rx(), [set({ setNo: 1 }), set({ setNo: 2 }), set({ setNo: 3 })])).toBe("done");
  });
  it("unilateral needs both sides", () => {
    const r = rx({ repsText: "8+8", sets: 1 });
    expect(statusFromSets(r, [set({ side: "left" })])).toBe("partial");
    expect(statusFromSets(r, [set({ side: "left" }), set({ side: "right" })])).toBe("done");
  });
  it("without a set count the first ticked set finishes the exercise", () => {
    expect(statusFromSets(rx({ sets: null }), [set()])).toBe("done");
  });
});

describe("restAfterSlot", () => {
  it("rest between sets, none after the last set", () => {
    const r = rx({ restText: "180s" });
    expect(restAfterSlot(r, { setNo: 1, side: null })).toBe(180);
    expect(restAfterSlot(r, { setNo: 3, side: null })).toBeNull();
  });
  it("between sides first, then between sets (plan §1: (30s)150s)", () => {
    const r = rx({ repsText: "12+12", sets: 2, restText: "(30s)150s" });
    expect(restAfterSlot(r, { setNo: 1, side: "left" })).toBe(30);
    expect(restAfterSlot(r, { setNo: 1, side: "right" })).toBe(150);
    expect(restAfterSlot(r, { setNo: 2, side: "right" })).toBeNull();
  });
  it("unilateral without a side rest uses the set rest", () => {
    expect(restAfterSlot(rx({ repsText: "8+8", sets: 2, restText: "120s" }), { setNo: 1, side: "left" })).toBe(120);
  });
  it("null for unreadable rest or unknown slot", () => {
    expect(restAfterSlot(rx({ restText: "" }), { setNo: 1, side: null })).toBeNull();
    expect(restAfterSlot(rx(), { setNo: 9, side: null })).toBeNull();
  });
});

describe("sessionProgress", () => {
  const a = rx({ id: "a" });
  const b = rx({ id: "b" });
  const opt = rx({ id: "o", optional: true });
  it("counts finished exercises; optional ones do not block completion", () => {
    expect(sessionProgress([{ prescription: a, log: null }, { prescription: opt, log: null }])).toEqual({ touched: 0, finished: 0, total: 1, complete: false });
    expect(sessionProgress([
      { prescription: a, log: log([set()], { status: "done" }) },
      { prescription: b, log: log([], { status: "skipped" }) },
      { prescription: opt, log: null },
    ])).toEqual({ touched: 2, finished: 2, total: 2, complete: true });
  });
  it("a touched optional exercise counts", () => {
    const p = sessionProgress([{ prescription: a, log: log([set()]) }, { prescription: opt, log: log([set()], { status: "partial" }) }]);
    expect(p).toEqual({ touched: 2, finished: 1, total: 2, complete: false });
  });
  it("an empty partial log (e.g. only a note) is not touched", () => {
    expect(sessionProgress([{ prescription: a, log: log([], { status: "partial" }) }]).touched).toBe(0);
  });
  it("an empty session is never complete", () => {
    expect(sessionProgress([]).complete).toBe(false);
  });
});

describe("sessionTodayState", () => {
  const a = rx({ id: "a" });
  const b = rx({ id: "b" });
  const opt = rx({ id: "o", optional: true });
  it("nothing logged (or only a note) → planned", () => {
    expect(sessionTodayState(sessionProgress([{ prescription: a, log: null }, { prescription: b, log: null }]))).toBe("planned");
    expect(sessionTodayState(sessionProgress([{ prescription: a, log: log([], { status: "partial" }) }]))).toBe("planned");
  });
  it("some sets or exercises logged → in progress", () => {
    expect(sessionTodayState(sessionProgress([{ prescription: a, log: log([set()], { status: "partial" }) }, { prescription: b, log: null }]))).toBe("inProgress");
    expect(sessionTodayState(sessionProgress([{ prescription: a, log: log([], { status: "skipped" }) }, { prescription: b, log: null }]))).toBe("inProgress");
  });
  it("every counted exercise finished → done; an untouched optional one does not hold it back", () => {
    expect(sessionTodayState(sessionProgress([
      { prescription: a, log: log([set()], { status: "done" }) },
      { prescription: b, log: log([], { status: "substituted" }) },
      { prescription: opt, log: null },
    ]))).toBe("done");
  });
  it("a session without exercises stays planned", () => {
    expect(sessionTodayState(sessionProgress([]))).toBe("planned");
  });
});

describe("pickSession", () => {
  const done = [{ prescription: rx(), log: log([set()], { status: "done" }) }];
  const open = [{ prescription: rx(), log: null }];
  it("prefers the session planned for today", () => {
    const s = [{ session: session("w1a", 1, 1), items: open }, { session: session("w1b", 1, 2, "2026-12-10"), items: open }];
    expect(pickSession(s, "2026-12-10")?.session.id).toBe("w1b");
  });
  it("otherwise the first unfinished in week and position order", () => {
    const s = [
      { session: session("w2a", 2, 1), items: open },
      { session: session("w1b", 1, 2), items: open },
      { session: session("w1a", 1, 1), items: done },
    ];
    expect(pickSession(s, "2026-12-10")?.session.id).toBe("w1b");
  });
  it("the last session when everything is finished; null without sessions", () => {
    const s = [{ session: session("w1a", 1, 1), items: done }, { session: session("w1b", 1, 2), items: done }];
    expect(pickSession(s, "2026-12-10")?.session.id).toBe("w1b");
    expect(pickSession([], "2026-12-10")).toBeNull();
  });
});

describe("isAsPlanned", () => {
  const planned = { side: null, reps: 8, distanceM: null, loadKg: 40, rir: 2 } as const;
  const set = { id: "s", exerciseLogId: "l", setNo: 1, side: null, repsDone: 8, distanceM: null, loadKg: 40, rir: 2, done: true };
  it("matches identical numbers", () => expect(isAsPlanned(planned, set)).toBe(true));
  it("treats empty done values as planned", () => expect(isAsPlanned(planned, { ...set, repsDone: null, loadKg: null, rir: null })).toBe(true));
  it("detects a changed load", () => expect(isAsPlanned(planned, { ...set, loadKg: 37.5 })).toBe(false));
  it("is false for an unticked set", () => expect(isAsPlanned(planned, { ...set, done: false })).toBe(false));
});

describe("strengthPlanToOpen", () => {
  it("the plan with the nearest session opens, else the first one", () => {
    const TODAY = "2027-01-04";
    const s = (programId: string, plannedOn: string | null) => ({ programId, plannedOn });
    expect(strengthPlanToOpen(["a", "b"], [s("a", "2027-01-08"), s("b", TODAY)], TODAY)).toBe("b");
    expect(strengthPlanToOpen(["a", "b"], [s("a", TODAY), s("b", TODAY)], TODAY)).toBe("a");
    expect(strengthPlanToOpen(["a", "b"], [s("a", null), s("b", "2026-12-01"), s("gone", TODAY)], TODAY)).toBe("a");
    expect(strengthPlanToOpen([], [], TODAY)).toBeNull();
  });
});
