import { describe, expect, it } from "vitest";
import { longRunDayHint } from "./long-run-day-hint";
import { hasOpenRunLog, loggedRunRowId, type LoggedRuns, todayActions, todayAdvice, todaySession, weighInDue, type TodayActionsInput, type TodaySession } from "./today-focus";

const ok = (verdict: "easy" | "normal" | "rest") => ({ verdict, confidence: "ok" as const });
const SESSIONS: TodaySession[] = ["planned", "race", "done", "rest", "none"];

describe("todaySession", () => {
  it("reads the state of the day from the plan rows", () => {
    const row = (status: "planned" | "done" | "changed" | "skipped", race = false) => ({ status, race });
    expect(todaySession([row("planned")], true)).toBe("planned");
    expect(todaySession([row("done"), row("planned")], true)).toBe("planned");
    expect(todaySession([row("planned"), row("planned", true)], true)).toBe("race");
    expect(todaySession([row("changed")], true)).toBe("done");
    expect(todaySession([row("done", true)], true)).toBe("done");
    expect(todaySession([row("skipped")], true)).toBe("rest");
    expect(todaySession([], true)).toBe("rest");
    expect(todaySession([], false)).toBe("none");
  });
});

describe("todayAdvice: one voice on the screen", () => {
  it("rest silences everything that would move, shorten or push a session", () => {
    for (const session of SESSIONS) {
      const a = todayAdvice({ readiness: ok("rest"), session, easierPlanProposed: true });
      expect(a).toMatchObject({ planProposals: false, moveToToday: false, shortRun: false, reluctance: false, lookBackHint: false });
      expect(a.sentence?.verdict).toBe("rest");
    }
  });

  it("easy keeps the short run but not 'Nie chce mi się', which can answer 'do the full session'", () => {
    expect(todayAdvice({ readiness: ok("easy"), session: "planned" })).toMatchObject({ shortRun: true, reluctance: false, planProposals: true });
  });

  it("normal does not say 'as planned' next to a card that eases the plan", () => {
    expect(todayAdvice({ readiness: ok("normal"), session: "planned" }).sentence?.context).toBe("planned");
    expect(todayAdvice({ readiness: ok("normal"), session: "planned", easierPlanProposed: true }).sentence?.context).toBe("changing");
    expect(todayAdvice({ readiness: ok("easy"), session: "planned", easierPlanProposed: true }).sentence?.context).toBe("planned");
  });

  it("a free day and a missed session do not contradict each other", () => {
    for (const session of ["rest", "none"] as const) {
      // "a free day fits well" / "something light" and "move the missed session to today" never stand together
      expect(todayAdvice({ readiness: ok("easy"), session })).toMatchObject({ planProposals: true, moveToToday: false });
      expect(todayAdvice({ readiness: ok("normal"), session, missedAsked: true })).toMatchObject({ moveToToday: true, sentence: { context: "none" } });
    }
    expect(todayAdvice({ readiness: ok("normal"), session: "rest" }).sentence?.context).toBe("rest");
    expect(todayAdvice({ readiness: ok("normal"), session: "planned", missedAsked: true }).sentence?.context).toBe("planned");
  });

  it("a day without a run but with strength planned is not called a free day", () => {
    for (const verdict of ["normal", "easy", "rest"] as const) {
      expect(todayAdvice({ readiness: ok(verdict), session: "rest", strengthPlanned: true }).sentence?.context).toBe("none");
      expect(todayAdvice({ readiness: ok(verdict), session: "planned", strengthPlanned: true }).sentence?.context).toBe("planned");
      // the strength session is behind the user: not "a free day, as planned"; an open run still decides
      expect(todayAdvice({ readiness: ok(verdict), session: "rest", trainingDone: true }).sentence?.context).toBe("done");
      expect(todayAdvice({ readiness: ok(verdict), session: "planned", trainingDone: true }).sentence?.context).toBe("planned");
    }
  });

  it("speaks about the long run only below normal and with a baseline", () => {
    expect(todayAdvice({ readiness: ok("easy"), session: "planned", longRun: true }).sentence?.context).toBe("long");
    expect(todayAdvice({ readiness: ok("normal"), session: "planned", longRun: true }).sentence?.context).toBe("planned");
    expect(todayAdvice({ readiness: { verdict: "easy", confidence: "low" }, session: "planned", longRun: true }).sentence?.context).toBe("planned");
    expect(todayAdvice({ readiness: ok("rest"), session: "done", longRun: true }).sentence?.context).toBe("done");
  });

  it("speaks about the long run exactly when the phone's hint does", () => {
    for (const verdict of ["normal", "easy", "rest"] as const)
      for (const confidence of ["ok", "low"] as const) {
        const context = todayAdvice({ readiness: { verdict, confidence }, session: "planned", longRun: true }).sentence?.context;
        const hint = longRunDayHint({ kind: "run", unit: "D1" }, { verdict, confidence, reasons: [] });
        expect(context === "long").toBe(hint !== null);
      }
  });

  it("mentions the coach only when the open session would change", () => {
    expect(todayAdvice({ readiness: ok("rest"), session: "planned", fromCoach: true }).tellCoach).toBe(true);
    expect(todayAdvice({ readiness: ok("normal"), session: "planned", fromCoach: true }).tellCoach).toBe(false);
    expect(todayAdvice({ readiness: ok("easy"), session: "done", fromCoach: true }).tellCoach).toBe(false);
  });

  it("after a logged run nothing speaks about training still ahead", () => {
    for (const session of SESSIONS)
      for (const verdict of ["normal", "easy", "rest"] as const) {
        const a = todayAdvice({ readiness: ok(verdict), session, runLogged: true, longRun: true, easierPlanProposed: true, fromCoach: true });
        expect(a.sentence?.context).toBe("done");
        expect(a).toMatchObject({ shortRun: false, reluctance: false, tellCoach: false });
      }
  });

  it("without readiness nothing is claimed and last week's hint may speak", () => {
    expect(todayAdvice({ readiness: null, session: "planned" })).toEqual({
      sentence: null, tellCoach: false, planProposals: true, moveToToday: true, shortRun: true, reluctance: true, lookBackHint: true,
    });
  });
});

describe("todayActions: one primary action", () => {
  const base: TodayActionsInput = {
    hour: 6, running: true, session: "planned", runLogged: false, verdict: null, hasPlan: true, strength: "none",
    food: { keepsDiary: true, mealTypes: [] }, weighInDue: false,
  };
  const primary = (over: Partial<TodayActionsInput>) => todayActions({ ...base, ...over }).primary;

  it("morning: breakfast for someone who keeps a diary, otherwise the session", () => {
    expect(primary({})).toBe("meal");
    expect(primary({ food: { keepsDiary: true, mealTypes: ["breakfast"] } })).toBe("confirm");
    expect(primary({ food: { keepsDiary: false, mealTypes: [] } })).toBe("confirm");
    expect(primary({ food: null })).toBe("confirm");
  });

  it("a run already in the journal is confirmed first, at any hour and any verdict", () => {
    expect(primary({ runLogged: true })).toBe("confirm");
    expect(primary({ runLogged: true, verdict: "rest", hour: 21 })).toBe("confirm");
  });

  it("rest verdict offers changing the session, never doing it", () => {
    for (const hour of [6, 13, 21]) expect(primary({ hour, verdict: "rest" })).toBe("adjust");
    const free = { verdict: "rest", session: "none", hasPlan: false, food: null } as const;
    expect(primary(free)).toBeNull();
    expect(primary({ ...free, running: false, strength: "planned" })).toBeNull();
  });

  it("race day opens the race", () => {
    expect(primary({ session: "race", verdict: "rest" })).toBe("race");
  });

  it("evening: the session, then dinner, then nothing", () => {
    expect(primary({ hour: 21 })).toBe("confirm");
    expect(primary({ hour: 21, session: "done", food: { keepsDiary: true, mealTypes: ["breakfast", "lunch"] } })).toBe("meal");
    expect(primary({ hour: 21, session: "done", food: { keepsDiary: true, mealTypes: ["dinner"] } })).toBeNull();
    expect(primary({ hour: 21, session: "rest", food: null })).toBeNull();
  });

  it("strength only: the strength session, done = nothing left", () => {
    const only = { running: false, session: "none", food: null, hasPlan: false } as const;
    expect(primary({ ...only, strength: "planned" })).toBe("strength");
    expect(primary({ ...only, strength: "done" })).toBeNull();
    expect(todayActions({ ...base, ...only, strength: "done" }).more).toEqual([]);
  });

  it("food only: the meal of this part of the day, also without a diary yet", () => {
    const only = { running: false, session: "none", hasPlan: false } as const;
    expect(primary({ ...only, food: { keepsDiary: false, mealTypes: [] } })).toBe("meal");
    expect(primary({ ...only, hour: 13, food: { keepsDiary: true, mealTypes: ["breakfast"] } })).toBe("meal");
    expect(primary({ ...only, hour: 13, food: { keepsDiary: true, mealTypes: ["breakfast", "lunch"] } })).toBeNull();
  });

  it("no plan: adding a run, never on a free day of a plan", () => {
    expect(primary({ session: "none", hasPlan: false, food: null })).toBe("workout");
    expect(primary({ session: "none", hasPlan: false, food: null, runLogged: true })).toBeNull();
    expect(primary({ session: "rest", food: null })).toBeNull();
  });

  it("weigh-in only in the morning, after everything else", () => {
    expect(primary({ session: "rest", food: null, weighInDue: true })).toBe("weight");
    expect(primary({ session: "rest", food: null, weighInDue: true, hour: 21 })).toBeNull();
    expect(primary({ weighInDue: true })).toBe("meal");
  });

  it("the primary action is never repeated under 'Więcej' and weight is not listed there", () => {
    for (const hour of [null, 6, 13, 21])
      for (const session of SESSIONS)
        for (const verdict of [null, "rest", "easy", "normal"] as const)
          for (const strength of ["planned", "done", "none"] as const) {
            const a = todayActions({ ...base, hour, session, verdict, strength, weighInDue: true });
            expect(a.more).not.toContain(a.primary);
            expect(a.more).not.toContain("weight");
            expect(new Set(a.more).size).toBe(a.more.length);
          }
  });
});

describe("two runs a day", () => {
  const row = (status: "planned" | "done" | "changed" | "skipped", id = "am", plannedKm = 10) => ({ status, race: false, id, plannedKm });
  const runs = (km: number[], planDayIds: string[] = []): LoggedRuns => ({ count: km.length, distanceKm: km.reduce((s, x) => s + x, 0), planDayIds });
  const decide = (rows: ReturnType<typeof row>[], logged: LoggedRuns, verdict: "rest" | "normal") => {
    const session = todaySession(rows, true);
    const runLogged = hasOpenRunLog(rows, logged);
    return {
      primary: todayActions({ hour: 13, running: true, session, runLogged, verdict, hasPlan: true, strength: "none", food: null, weighInDue: false }).primary,
      context: todayAdvice({ readiness: ok(verdict), session, runLogged }).sentence?.context,
    };
  };
  const day = [row("done"), row("planned", "pm", 6)];

  it("the morning run belongs to its done row; the afternoon session is still ahead", () => {
    expect(hasOpenRunLog(day, runs([10]))).toBe(false);
    expect(hasOpenRunLog(day, runs([10], ["am"]))).toBe(false);
    expect(hasOpenRunLog([row("changed"), row("planned", "pm")], runs([7]))).toBe(false);
    expect(decide(day, runs([10]), "rest")).toEqual({ primary: "adjust", context: "planned" });
    expect(decide(day, runs([10]), "normal")).toEqual({ primary: "confirm", context: "planned" });
  });

  it("a first session recorded in two parts does not stand for the second one, also on a rest day", () => {
    // the longer part is linked to the session, or the session was ticked by hand and no part is linked
    for (const parts of [runs([7.5, 2.5], ["am"]), runs([6, 4]), runs([2, 6, 2])]) {
      expect(hasOpenRunLog(day, parts)).toBe(false);
      expect(decide(day, parts, "rest")).toEqual({ primary: "adjust", context: "planned" });
    }
  });

  it("the second run in the journal waits to be confirmed", () => {
    expect(hasOpenRunLog(day, runs([10, 6]))).toBe(true);
    expect(decide(day, runs([10, 6]), "rest")).toEqual({ primary: "confirm", context: "done" });
    // the first run is linked, the second is not: too far from its plan (9 of 6 km), or from a source that is never linked
    expect(hasOpenRunLog(day, runs([10, 9], ["am"]))).toBe(true);
    expect(hasOpenRunLog(day, runs([10, 6], ["am"]))).toBe(true);
    // linked to the open session by hand
    expect(hasOpenRunLog(day, runs([6], ["pm"]))).toBe(true);
    // no planned distance to compare with: the number of runs decides
    expect(hasOpenRunLog([row("done", "am", 0), row("planned", "pm")], runs([4, 3]))).toBe(true);
  });

  it("a run made up for another day's session leaves today's own session open", () => {
    expect(hasOpenRunLog([row("planned", "pm")], runs([8], ["yesterday"]))).toBe(false);
    expect(hasOpenRunLog([row("planned", "pm")], runs([8]))).toBe(true);
  });

  it("the logged run is tied to its own session in either order of the rows", () => {
    for (const rows of [day, [...day].reverse()]) {
      expect(loggedRunRowId(rows, runs([10]))).toBe("am");
      expect(loggedRunRowId(rows, runs([10], ["am"]))).toBe("am");
      expect(loggedRunRowId(rows, runs([10, 6]))).toBe("pm");
      expect(loggedRunRowId(rows, undefined)).toBeNull();
    }
    const open = [row("planned", "pm", 6), row("planned", "am")];
    expect(loggedRunRowId(open, runs([10], ["am"]))).toBe("am");
    expect(loggedRunRowId([row("planned", "pm")], runs([8]))).toBe("pm");
    expect(loggedRunRowId([row("planned", "pm")], runs([8], ["yesterday"]))).toBeNull();
    expect(loggedRunRowId([row("skipped")], runs([5]))).toBe("am");
  });

  it("a run on a free or skipped day counts, no run never does", () => {
    expect(hasOpenRunLog([], runs([5]))).toBe(true);
    expect(hasOpenRunLog([], runs([5], ["yesterday"]))).toBe(true);
    expect(hasOpenRunLog([row("skipped")], runs([5]))).toBe(true);
    expect(hasOpenRunLog([row("planned")], undefined)).toBe(false);
  });
});

describe("weighInDue", () => {
  it("is weekly, and only for people who weigh themselves", () => {
    expect(weighInDue([])).toBe(false);
    expect(weighInDue([8])).toBe(false);
    expect(weighInDue([1, 2, 8])).toBe(false);
    expect(weighInDue([7, 14])).toBe(true);
    expect(weighInDue([40, 50])).toBe(false);
  });
});
