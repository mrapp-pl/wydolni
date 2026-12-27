import { describe, expect, it } from "vitest";
import type { StrengthExerciseLog, StrengthPrescription, StrengthSetLog } from "./strength";
import { strengthWeekLine, strengthWeeksTable, type DatedSession } from "./strength-weeks";

function rx(id: string, over: Partial<StrengthPrescription> = {}): StrengthPrescription {
  return {
    id, sessionId: "s1", position: 1, exercise: "hip thrust", catalogKey: null, repsText: "10", sets: 2, rir: "", tempo: "",
    restText: "", loadText: "", coachComment: "", videoUrl: "", optional: false, ...over,
  };
}
function set(over: Partial<StrengthSetLog> = {}): StrengthSetLog {
  return { id: "x", exerciseLogId: "l1", setNo: 1, side: null, repsDone: null, distanceM: null, loadKg: null, rir: null, done: true, ...over };
}
function log(status: StrengthExerciseLog["status"], sets: StrengthSetLog[] = [set()]): StrengthExerciseLog {
  return { id: "l1", prescriptionId: "p", athleteId: "a", status, substitute: "", athleteNote: "", coachReply: "", loggedAt: "2026-12-01T10:00:00Z", sets };
}

const done = (plannedOn: string | null): DatedSession => ({ plannedOn, items: [{ prescription: rx("a"), log: log("done") }] });
const partial = (plannedOn: string): DatedSession => ({
  plannedOn,
  items: [{ prescription: rx("a"), log: log("done") }, { prescription: rx("b"), log: log("partial") }],
});
const untouched = (plannedOn: string): DatedSession => ({ plannedOn, items: [{ prescription: rx("a"), log: null }] });

// Weeks: 2026-11-30 (Mon) … 2026-12-06, 2026-12-07 … 2026-12-13, 2026-12-14 … 2026-12-20.
describe("strengthWeeksTable", () => {
  it("counts planned and done sessions per Mon–Sun week, oldest first", () => {
    const table = strengthWeeksTable(
      [done("2026-11-30"), done("2026-12-06"), done("2026-12-07"), untouched("2026-12-10"), done("2026-12-20")],
      [],
      "2026-11-30",
      3,
    );
    expect(table).toEqual([{ planned: 2, done: 2 }, { planned: 2, done: 1 }, { planned: 1, done: 1 }]);
  });

  it("a week without sessions is null, not 0/0", () => {
    expect(strengthWeeksTable([done("2026-12-08")], [], "2026-11-30", 3)).toEqual([null, { planned: 1, done: 1 }, null]);
    expect(strengthWeeksTable([], [], "2026-11-30", 2)).toEqual([null, null]);
  });

  it("sessions without a date and outside the range are ignored", () => {
    expect(strengthWeeksTable([done(null), done("2026-11-29"), done("2026-12-14")], [], "2026-11-30", 2)).toEqual([null, null]);
  });

  it("a partly logged session counts as planned, not done", () => {
    expect(strengthWeeksTable([partial("2026-12-01")], [], "2026-11-30", 1)).toEqual([{ planned: 1, done: 0 }]);
  });

  it("skipped and substituted exercises finish a session; an untouched optional one does not block it", () => {
    const s: DatedSession = {
      plannedOn: "2026-12-02",
      items: [
        { prescription: rx("a"), log: log("skipped", []) },
        { prescription: rx("b"), log: log("substituted", []) },
        { prescription: rx("c", { optional: true }), log: null },
      ],
    };
    expect(strengthWeeksTable([s], [], "2026-11-30", 1)).toEqual([{ planned: 1, done: 1 }]);
  });
});

describe("strengthWeekLine (#2101)", () => {
  it("counts sessions and ticked sets of the dated sessions in the week; a skipped exercise is not pointed out", () => {
    const logged = (id: string, l: StrengthExerciseLog) => ({ prescription: rx(id), log: { ...l, prescriptionId: id } });
    const full: DatedSession = { plannedOn: "2026-12-07", items: [logged("c", log("done"))] };
    const skippedOne: DatedSession = { plannedOn: "2026-12-10", items: [logged("e", log("done", [set(), set({ setNo: 2 })])), logged("b", log("skipped", []))] };
    expect(strengthWeekLine([full, skippedOne, untouched("2026-12-13"), done("2026-12-14"), done(null)], [], "2026-12-07")).toEqual({ planned: 3, done: 2, sets: 3 });
  });

  it("is null for a week without a dated session", () => {
    expect(strengthWeekLine([done(null), done("2026-12-14")], [], "2026-12-07")).toBeNull();
  });
});

describe("a planned session counts as done when it was ticked or recorded with a watch", () => {
  const day = "2026-12-08";
  const watch = { date: day, sport: "strength" } as const;
  const count = (sessions: DatedSession[], journal: Parameters<typeof strengthWeekLine>[1]) => {
    const line = strengthWeekLine(sessions, journal, "2026-12-07");
    // The 8-week table on the same screen must show the same numbers.
    expect(strengthWeeksTable(sessions, journal, "2026-12-07", 1)).toEqual([{ planned: line!.planned, done: line!.done }]);
    return `${line!.done}/${line!.planned}`;
  };

  it("ticked only", () => expect(count([done(day)], [])).toBe("1/1"));
  it("watch only", () => expect(count([untouched(day)], [watch])).toBe("1/1"));
  it("both on the same day are one session", () => {
    expect(count([done(day)], [watch])).toBe("1/1");
    expect(count([done(day), untouched(day)], [watch])).toBe("1/2");
  });
  it("neither", () => expect(count([untouched(day)], [])).toBe("0/1"));

  it("another sport or another day does not count, and recordings never exceed the plan", () => {
    expect(count([untouched(day)], [{ date: day, sport: "run" }, { date: "2026-12-09", sport: "strength" }])).toBe("0/1");
    expect(count([untouched(day)], [watch, watch])).toBe("1/1");
    expect(count([untouched(day), untouched(day)], [watch, watch])).toBe("2/2");
  });

  it("a partly ticked session recorded with a watch is done", () => expect(count([partial(day)], [watch])).toBe("1/1"));
});
