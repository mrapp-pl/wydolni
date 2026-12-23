import { describe, expect, it } from "vitest";
import type { StrengthExerciseLog, StrengthPrescription, StrengthSetLog } from "./strength";
import {
  estimateStrengthSession,
  estimateStrengthSessionMinutes,
  STRENGTH_LOAD_RULES,
  strengthLoadActivities,
  strengthMinutesOn,
  strengthSessionDay,
  strengthSessionDays,
  type StrengthLoadSession,
  withoutJournalDuplicates,
} from "./strength-load";
import type { SessionItem } from "./strength-session";
import { weekTimeByKind } from "./week-time";
import { estimateRpe, loadSeries, runLoadStatus, sessionLoad } from "./training-load";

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
const threeSets = (over: Partial<StrengthSetLog> = {}) => [1, 2, 3].map((n) => set({ setNo: n, ...over }));
/** 10 reps × 4 s (tempo 2011) × 3 sets + 2 × 150 s rest + 60 s changeover = 480 s = 8 min. */
const hipThrust: SessionItem = { prescription: rx(), log: log(threeSets()) };

describe("estimateStrengthSession", () => {
  it("work from reps × tempo, the coach's rest and one changeover; RPE 7 from the planned rir2", () => {
    expect(estimateStrengthSession([hipThrust])).toEqual({ minutes: 8, rpe: 7, load: 56, sets: 3, estimated: true });
  });

  it("unilateral sets use the between-sides rest inside a set and the between-sets rest after it", () => {
    // 8 reps × 3 s (no tempo) = 24 s per side; L1 →30→ R1 →150→ L2 →30→ R2; 60 + 4×24 + 210 = 366 s → 6 min
    const item: SessionItem = {
      prescription: rx({ repsText: "8+8", sets: 2, tempo: "", restText: "(30s)150s" }),
      log: log([set({ setNo: 2, side: "right" }), set({ setNo: 1, side: "left" }), set({ setNo: 1, side: "right" }), set({ setNo: 2, side: "left" })]),
    };
    const est = estimateStrengthSession([item]);
    expect(est.minutes).toBe(6);
    expect(est.sets).toBe(4);
  });

  it("distance sets take a fixed time; exercises add up", () => {
    // farmer's walk 20m+20m × 1: 45 + 10 (default side rest) + 45 + 60 = 160 s; with the hip thrust: 640 s → 11 min
    const walk: SessionItem = {
      prescription: rx({ id: "p2", repsText: "20m+20m", sets: 1, tempo: "-", restText: "", rir: "" }),
      log: log([set({ side: "left" }), set({ side: "right" })], { prescriptionId: "p2" }),
    };
    expect(estimateStrengthSessionMinutes([hipThrust, walk])).toBe(11);
  });

  it("logged reps replace the plan", () => {
    // 5 reps × 4 s × 3 + 300 + 60 = 420 s
    expect(estimateStrengthSessionMinutes([{ prescription: rx(), log: log(threeSets({ repsDone: 5 })) }])).toBe(7);
  });

  it("explosive tempo phases count as one second", () => {
    // 20X0 = 3 s per rep: 3 × 30 + 300 + 60 = 450 s → 8 min (7.5 rounds up)
    expect(estimateStrengthSessionMinutes([{ prescription: rx({ tempo: "20X0" }), log: log(threeSets()) }])).toBe(8);
  });

  it("a finished exercise without ticked sets counts as its planned sets", () => {
    expect(estimateStrengthSession([{ prescription: rx(), log: log([]) }]).minutes).toBe(8);
    expect(estimateStrengthSession([{ prescription: rx(), log: log([], { status: "substituted", substitute: "machine" }) }]).sets).toBe(3);
  });

  it("skipped, untouched and partial-without-sets exercises add nothing", () => {
    const none = { minutes: 0, rpe: STRENGTH_LOAD_RULES.rpeDefault, load: 0, sets: 0, estimated: true };
    expect(estimateStrengthSession([])).toEqual(none);
    expect(estimateStrengthSession([{ prescription: rx(), log: null }])).toEqual(none);
    expect(estimateStrengthSession([{ prescription: rx(), log: log(threeSets(), { status: "skipped" }) }])).toEqual(none);
    expect(estimateStrengthSession([{ prescription: rx(), log: log([], { status: "partial" }) }])).toEqual(none);
    expect(estimateStrengthSession([{ prescription: rx(), log: log(threeSets({ done: false }), { status: "partial" }) }])).toEqual(none);
  });

  it("RPE follows the average logged RIR, the plan when a set has none, and 6 without any RIR", () => {
    const rpe = (sets: StrengthSetLog[], rir = "rir2") => estimateStrengthSession([{ prescription: rx({ rir }), log: log(sets) }]).rpe;
    expect(rpe(threeSets({ rir: 0 }))).toBe(8);
    expect(rpe(threeSets({ rir: 1 }))).toBe(8);
    expect(rpe(threeSets({ rir: 3 }))).toBe(6);
    expect(rpe([set({ setNo: 1, rir: 0 }), set({ setNo: 2, rir: 3 }), set({ setNo: 3, rir: 3 })])).toBe(7);
    expect(rpe(threeSets(), "")).toBe(6);
  });

  it("clamps very short and very long sessions", () => {
    const one: SessionItem = { prescription: rx({ sets: 1, repsText: "5" }), log: log([set()]) };
    expect(estimateStrengthSessionMinutes([one])).toBe(STRENGTH_LOAD_RULES.minMinutes);
    const many = Array.from({ length: 25 }, () => hipThrust);
    expect(estimateStrengthSessionMinutes(many)).toBe(STRENGTH_LOAD_RULES.maxMinutes);
  });
});

describe("strengthSessionDay", () => {
  const ticked = (...times: string[]): SessionItem[] => times.map((loggedAt, i) => ({ prescription: rx({ id: `p${i}` }), log: log(threeSets(), { prescriptionId: `p${i}`, loggedAt }) }));

  it("a session ticked in one go days later counts on its planned day", () => {
    expect(strengthSessionDay({ plannedOn: "2026-12-01" }, ticked("2026-12-02T07:00:00Z", "2026-12-02T07:01:00Z"))).toBe("2026-12-01");
    expect(strengthSessionDays({ plannedOn: "2026-12-01" }, ticked("2026-12-02T07:00:00Z"))).toEqual({ day: "2026-12-01", otherDay: "2026-12-02" });
    expect(strengthSessionDay({ plannedOn: "2026-12-01" }, ticked("2026-12-08T07:00:00Z"))).toBe("2026-12-01");
    // More than a week later it is no longer a late tick.
    expect(strengthSessionDay({ plannedOn: "2026-12-01" }, ticked("2026-12-09T07:00:00Z"))).toBe("2026-12-09");
  });

  it("sets logged during the training give the day of the training", () => {
    expect(strengthSessionDays({ plannedOn: "2026-12-01" }, ticked("2026-12-02T17:00:00Z", "2026-12-02T17:15:00Z"))).toEqual({ day: "2026-12-02", otherDay: "2026-12-01" });
    expect(strengthSessionDays({ plannedOn: "2026-12-03" }, ticked("2026-12-02T17:00:00Z"))).toEqual({ day: "2026-12-02", otherDay: null });
  });

  it("a session that ends after midnight stays on the planned day", () => {
    expect(strengthSessionDays({ plannedOn: "2026-12-01" }, ticked("2026-12-01T22:30:00Z", "2026-12-01T23:20:00Z"))).toEqual({ day: "2026-12-01", otherDay: null });
  });

  it("without a planned day is the Warsaw day of the latest log, ignoring skipped ones", () => {
    const items: SessionItem[] = [
      { prescription: rx(), log: log(threeSets(), { loggedAt: "2026-12-01T10:00:00Z" }) },
      { prescription: rx({ id: "p2" }), log: log(threeSets(), { prescriptionId: "p2", loggedAt: "2026-12-01T23:30:00Z" }) },
      { prescription: rx({ id: "p3" }), log: log([], { prescriptionId: "p3", status: "skipped", loggedAt: "2026-12-05T10:00:00Z" }) },
    ];
    expect(strengthSessionDay({ plannedOn: null }, items)).toBe("2026-12-02");
  });

  it("falls back to the planned day, then null", () => {
    expect(strengthSessionDay({ plannedOn: "2026-12-03" }, [{ prescription: rx(), log: null }])).toBe("2026-12-03");
    expect(strengthSessionDay({ plannedOn: null }, [])).toBeNull();
  });
});

describe("strengthLoadActivities", () => {
  const session = (plannedOn: string | null, items: SessionItem[]) => ({ session: { plannedOn }, items });

  it("one estimated strength activity per session with something done, sorted by day", () => {
    const later = { prescription: rx(), log: log(threeSets({ rir: 0 }), { loggedAt: "2026-12-04T17:00:00Z" }) };
    const rows = strengthLoadActivities([session(null, [later]), session("2026-12-02", [hipThrust]), session("2026-12-03", [{ prescription: rx(), log: null }])]);
    expect(rows).toEqual([
      { date: "2026-12-01", durationS: 480, rpe: null, sport: "strength", unitCode: null, race: false, estimatedRpe: 7 },
      { date: "2026-12-04", durationS: 480, rpe: null, sport: "strength", unitCode: null, race: false, estimatedRpe: 8 },
    ]);
  });

  it("keeps the journal entry when the same day already has a logged strength activity", () => {
    const journal = [
      { date: "2026-12-01", sport: "strength" },
      { date: "2026-12-04", sport: "run" },
    ];
    const other = { prescription: rx(), log: log(threeSets(), { loggedAt: "2026-12-04T10:00:00Z" }) };
    expect(strengthLoadActivities([session(null, [hipThrust]), session(null, [other])], journal).map((r) => r.date)).toEqual(["2026-12-04"]);
  });

  it("feeds the existing load model: minutes × RIR-based effort, counted as estimated", () => {
    const [row] = strengthLoadActivities([session(null, [hipThrust])]);
    expect(row).toBeDefined();
    if (!row) return;
    expect(sessionLoad(row)).toEqual({ load: 56, estimated: true, source: "guess" });
    const series = loadSeries([row], "2026-12-01", "2026-12-01");
    expect(series.sessions).toBe(1);
    expect(series.estimated).toBe(1);
    expect(series.points[0]?.load).toBe(56);
  });
});

describe("estimateRpe with a caller estimate", () => {
  it("uses a valid estimatedRpe and ignores an invalid one", () => {
    expect(estimateRpe({ unitCode: null, estimatedRpe: 8 })).toBe(8);
    expect(estimateRpe({ unitCode: null, estimatedRpe: 11 })).toBe(4);
    expect(estimateRpe({ unitCode: null, estimatedRpe: null })).toBe(4);
    expect(estimateRpe({ unitCode: null, race: true })).toBe(9);
  });
});

describe("runLoadStatus with strength sessions (#2100)", () => {
  it("adds module sessions to the run totals and leaves the result unchanged without them", () => {
    const runs = Array.from({ length: 20 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, durationS: 2400 }));
    const plain = runLoadStatus(runs, "2026-12-20");
    expect(runLoadStatus(runs, "2026-12-20", [])).toEqual(plain);
    const gym = strengthLoadActivities([{ session: { plannedOn: null }, items: [{ prescription: rx(), log: log(threeSets(), { loggedAt: "2026-12-19T17:00:00Z" }) }] }]);
    const withGym = runLoadStatus(runs, "2026-12-20", gym);
    expect(withGym.fatigue).toBeGreaterThan(plain.fatigue);
  });
});

describe("withoutJournalDuplicates", () => {
  it("drops module rows only on days with a journal strength activity", () => {
    const rows = [{ date: "2026-12-01" }, { date: "2026-12-02" }, { date: "2026-12-03" }];
    const journal = [
      { date: "2026-12-01", sport: "strength" },
      { date: "2026-12-02", sport: "run" },
    ];
    expect(withoutJournalDuplicates(rows, journal)).toEqual([{ date: "2026-12-02" }, { date: "2026-12-03" }]);
    expect(withoutJournalDuplicates(rows, [])).toEqual(rows);
  });
});

describe("a session recorded by the watch and ticked on another day", () => {
  const session = (plannedOn: string, loggedAt: string) => ({ session: { plannedOn }, items: [{ prescription: rx(), log: log(threeSets(), { loggedAt }) }] });
  const watch = (date: string) => ({ date, sport: "strength", durationS: 3000 });
  const run = { date: "2026-12-01", sport: "run", durationS: 3600 };
  const minutes = (sessions: StrengthLoadSession[], journal: { date: string; sport: string; durationS: number }[], monday = "2026-11-30") =>
    weekTimeByKind([run, ...journal], strengthLoadActivities(sessions), monday)?.find((k) => k.kind === "strength")?.minutes;

  it("counts once when it was trained on the planned day and ticked a day later", () => {
    expect(minutes([session("2026-12-01", "2026-12-02T07:00:00Z")], [watch("2026-12-01")])).toBe(50);
  });

  it("counts once when it was trained and ticked a day after the planned day, also across weeks", () => {
    expect(minutes([session("2026-12-01", "2026-12-02T18:00:00Z")], [watch("2026-12-02")])).toBe(50);
    expect(strengthLoadActivities([session("2026-12-06", "2026-12-07T18:00:00Z")], [watch("2026-12-07")])).toEqual([]);
    expect(minutes([session("2026-12-06", "2026-12-07T18:00:00Z")], [watch("2026-12-07")])).toBeUndefined();
  });

  it("one recording stands for one session: the other session keeps its estimate", () => {
    const both = [session("2026-12-01", "2026-12-02T18:00:00Z"), session("2026-12-02", "2026-12-02T18:05:00Z")];
    expect(strengthLoadActivities(both, [watch("2026-12-02")]).map((r) => r.date)).toEqual(["2026-12-01"]);
    expect(strengthLoadActivities(both, [watch("2026-12-01"), watch("2026-12-02")])).toEqual([]);
    const late = [session("2026-12-01", "2026-12-03T18:00:00Z"), session("2026-12-02", "2026-12-03T18:05:00Z")];
    expect(strengthLoadActivities(late, [watch("2026-12-03")])).toHaveLength(1);
  });

  it("does not add estimated minutes to the kcal target of the planned day", () => {
    const s = [session("2026-12-01", "2026-12-02T18:00:00Z")];
    expect(strengthMinutesOn("2026-12-01", s, [watch("2026-12-02")])).toEqual({ minutes: 0, source: "none" });
    expect(strengthMinutesOn("2026-12-01", s)).toEqual({ minutes: 8, source: "logged" });
  });
});

describe("strengthMinutesOn", () => {
  const trained = { session: { plannedOn: "2026-12-01" }, items: [hipThrust] };
  const planned = { session: { plannedOn: "2026-12-05" }, items: [{ prescription: rx(), log: null }] as SessionItem[] };

  it("counts a trained session on its day by the done sets", () => {
    expect(strengthMinutesOn("2026-12-01", [trained])).toEqual({ minutes: 8, source: "logged" });
  });

  it("counts a planned, untrained session by its planned sets (optional exercises left out)", () => {
    expect(strengthMinutesOn("2026-12-05", [planned])).toEqual({ minutes: 8, source: "planned" });
    const optionalOnly = { session: { plannedOn: "2026-12-05" }, items: [{ prescription: rx({ optional: true }), log: null }] as SessionItem[] };
    expect(strengthMinutesOn("2026-12-05", [optionalOnly])).toEqual({ minutes: 0, source: "none" });
  });

  it("is zero on other days", () => {
    expect(strengthMinutesOn("2026-12-02", [trained, planned])).toEqual({ minutes: 0, source: "none" });
  });

  it("counts nothing for a session whose exercises are all skipped, and only the rest when some are", () => {
    const skipped: SessionItem = { prescription: rx(), log: log([], { status: "skipped" }) };
    expect(strengthMinutesOn("2026-12-05", [{ session: { plannedOn: "2026-12-05" }, items: [skipped] }])).toEqual({ minutes: 0, source: "none" });
    const partly = [skipped, { prescription: rx({ id: "p2" }), log: null }];
    expect(strengthMinutesOn("2026-12-05", [{ session: { plannedOn: "2026-12-05" }, items: partly }])).toEqual({ minutes: 8, source: "planned" });
  });

  it("the journal's measured duration wins over the module, for a trained and for a planned session", () => {
    const journal = (date: string, durationS: number, sport = "strength") => [{ date, sport, durationS }];
    expect(strengthMinutesOn("2026-12-01", [trained], journal("2026-12-01", 3300))).toEqual({ minutes: 55, source: "logged" });
    expect(strengthMinutesOn("2026-12-05", [planned], journal("2026-12-05", 3300))).toEqual({ minutes: 55, source: "logged" });
    expect(strengthMinutesOn("2026-12-05", [], [...journal("2026-12-05", 1800), ...journal("2026-12-05", 1200)]).minutes).toBe(50);
    expect(strengthMinutesOn("2026-12-01", [trained], journal("2026-12-01", 3300, "run")).minutes).toBe(8);
  });

  it("a journal entry without a duration does not drop the module's minutes", () => {
    expect(strengthMinutesOn("2026-12-01", [trained], [{ date: "2026-12-01", sport: "strength", durationS: 0 }])).toEqual({ minutes: 8, source: "logged" });
  });
});
