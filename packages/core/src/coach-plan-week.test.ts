import { describe, expect, it } from "vitest";
import { coachPlanWeeks, copyWeekForward, nextFreeDay, runsOfSessions, sessionCopyDay, type CoachWeekDay, type SessionRun } from "./coach-plan-week";

const day = (date: string, over: Partial<CoachWeekDay> = {}): CoachWeekDay => ({ id: date, day: date, km: 10, race: false, athleteNote: null, ...over });
const TODAY = "2026-12-23"; // a Wednesday

describe("coachPlanWeeks", () => {
  it("lists every week of the range from Monday, the empty ones too, with km and free days from today on", () => {
    const weeks = coachPlanWeeks([day("2026-12-26", { km: 12.5 }), day("2026-12-24"), day("2026-12-15")], { from: "2026-12-16", to: "2026-12-30", today: TODAY });
    expect(weeks.map((w) => [w.start, w.end, w.days.length, w.plannedKm])).toEqual([
      ["2026-12-14", "2026-12-20", 1, 10],
      ["2026-12-21", "2026-12-27", 2, 22.5],
      ["2026-12-28", "2027-01-03", 0, 0],
    ]);
    expect(weeks[0]!.freeDays).toEqual([]);
    expect(weeks[1]!.days.map((d) => d.day)).toEqual(["2026-12-24", "2026-12-26"]);
    expect(weeks[1]!.freeDays).toEqual(["2026-12-23", "2026-12-25", "2026-12-27"]);
    expect(weeks[2]!.freeDays).toHaveLength(7);
  });

  it("keeps the order of two sessions on one day", () => {
    const [week] = coachPlanWeeks([day("2026-12-24", { id: "am" }), day("2026-12-24", { id: "pm" })], { from: TODAY, to: TODAY, today: TODAY });
    expect(week!.days.map((d) => d.id)).toEqual(["am", "pm"]);
  });
});

describe("nextFreeDay", () => {
  it("skips taken days, never goes before today", () => {
    expect(nextFreeDay([day("2026-12-25")], "2026-12-24", TODAY)).toBe("2026-12-26");
    expect(nextFreeDay([], "2026-12-01", TODAY)).toBe(TODAY);
    expect(nextFreeDay([day("2026-12-31"), day("2027-01-01")], "2026-12-30", TODAY)).toBe("2027-01-02");
  });

  it("four full weeks: simply the next day", () => {
    const full = Array.from({ length: 40 }, (_, i) => day(new Date(Date.UTC(2026, 11, 24 + i)).toISOString().slice(0, 10)));
    expect(nextFreeDay(full, TODAY, TODAY)).toBe("2026-12-24");
  });
});

describe("sessionCopyDay", () => {
  it("a week later, or the next free day when that one is taken or past", () => {
    expect(sessionCopyDay([day("2026-12-24")], "2026-12-24", TODAY)).toBe("2026-12-31");
    expect(sessionCopyDay([day("2026-12-24"), day("2026-12-31")], "2026-12-24", TODAY)).toBe("2027-01-01");
    expect(sessionCopyDay([day("2026-12-10")], "2026-12-10", TODAY)).toBe(TODAY);
  });
});

describe("copyWeekForward", () => {
  const week = [day("2026-12-21"), day("2026-12-24"), day("2026-12-26", { race: true }), day("2026-12-27")];

  it("same weekdays a week later, without the race", () => {
    const { copies, skipped } = copyWeekForward(week, "2026-12-23", TODAY);
    expect(copies.map((c) => [c.source.day, c.day])).toEqual([["2026-12-21", "2026-12-28"], ["2026-12-24", "2026-12-31"], ["2026-12-27", "2027-01-03"]]);
    expect(skipped).toBe(0);
  });

  it("leaves days that have a session or have passed; copying twice adds nothing", () => {
    const once = [...week, ...copyWeekForward(week, "2026-12-21", TODAY).copies.map((c) => day(c.day))];
    expect(copyWeekForward(once, "2026-12-21", TODAY)).toEqual({ copies: [], skipped: 3 });
    const lastWeek = [day("2026-12-14"), day("2026-12-17")];
    expect(copyWeekForward(lastWeek, "2026-12-14", TODAY)).toMatchObject({ copies: [{ day: "2026-12-24" }], skipped: 1 });
  });

  it("two sessions of one day are copied together", () => {
    expect(copyWeekForward([day("2026-12-24", { id: "am" }), day("2026-12-24", { id: "pm" })], "2026-12-24", TODAY).copies.map((c) => c.source.id)).toEqual(["am", "pm"]);
  });
});

describe("runsOfSessions", () => {
  const run = (id: string, date: string, km: number, sessionId: string | null = null): SessionRun => ({ id, day: date, km, sessionId });
  const sessions = [{ id: "tue", day: "2026-12-22" }, { id: "wed", day: "2026-12-23" }];

  it("runs of the day count together; the longest one is where the coach goes", () => {
    expect([...runsOfSessions(sessions, [run("a", "2026-12-22", 2), run("b", "2026-12-22", 8)])]).toEqual([["tue", { km: 10, runId: "b" }]]);
  });

  it("a session done a day later belongs to its own session, not to the one of that day", () => {
    expect([...runsOfSessions(sessions, [run("a", "2026-12-23", 8, "tue")])]).toEqual([["tue", { km: 8, runId: "a" }]]);
  });

  it("two sessions on one day: the linked run counts for its own session only", () => {
    const twice = [{ id: "am", day: "2026-12-22" }, { id: "pm", day: "2026-12-22" }];
    const out = runsOfSessions(twice, [run("a", "2026-12-22", 10, "am"), run("b", "2026-12-22", 5)]);
    expect([...out]).toEqual([["am", { km: 10, runId: "a" }], ["pm", { km: 5, runId: "b" }]]);
  });

  it("a link to a session that is no longer in the plan does not hide the run", () => {
    expect(runsOfSessions(sessions, [run("a", "2026-12-23", 8, "gone")]).get("wed")).toEqual({ km: 8, runId: "a" });
  });
});
