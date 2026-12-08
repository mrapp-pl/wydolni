import { addDays } from "./calendar";
import { describe, expect, it } from "vitest";
import { complianceOf, isRecapWindow, lastWeekRecapView, lastWeekStart, weekRecap, weightChangeKg, weekRecovery, weekStreak, forgivingStreak,
  weekConsistency, complianceMark, streakSummary, streakShieldNote, streakExplainer, SHIELD_EVERY_WEEKS, type RecapDay } from "./week-recap";

const plan = (distanceKm: number, durationS = 0, skipped = false) => ({ distanceKm, durationS, skipped });
const done = (distanceKm: number, durationS = 0) => ({ distanceKm, durationS });

describe("complianceOf", () => {
  it("progi jak w TrainingPeaks: 80–120% zgodnie, 50–150% blisko, reszta rozjazd", () => {
    expect(complianceOf(plan(10), done(10), true)).toBe("good");
    expect(complianceOf(plan(10), done(8), true)).toBe("good");
    expect(complianceOf(plan(10), done(12), true)).toBe("good");
    expect(complianceOf(plan(10), done(7.9), true)).toBe("close");
    expect(complianceOf(plan(10), done(15), true)).toBe("close");
    expect(complianceOf(plan(10), done(4.9), true)).toBe("off");
    expect(complianceOf(plan(10), done(16), true)).toBe("off");
  });

  it("czas, gdy plan nie ma dystansu; brak planu, pominięty, opuszczony, jeszcze przed terminem", () => {
    expect(complianceOf(plan(0, 3600), done(9, 3300), true)).toBe("good");
    expect(complianceOf(null, done(5), true)).toBe("extra");
    expect(complianceOf(null, null, true)).toBe("none");
    expect(complianceOf(plan(8, 0, true), null, true)).toBe("skipped");
    expect(complianceOf(plan(8, 0, true), done(5), true)).toBe("extra");
    expect(complianceOf(plan(8), null, true)).toBe("missed");
    expect(complianceOf(plan(8), null, false)).toBe("pending");
  });
});

describe("weekRecap", () => {
  const week: RecapDay[] = [
    { date: "2026-11-09", planned: plan(8), done: done(8.2) },
    { date: "2026-11-10", planned: null, done: null },
    { date: "2026-11-11", planned: plan(10), done: done(6) },
    { date: "2026-11-12", planned: plan(6), done: null },
    { date: "2026-11-13", planned: null, done: done(5) },
    { date: "2026-11-14", planned: plan(6, 0, true), done: null },
    { date: "2026-11-15", planned: plan(16), done: done(17) },
  ];

  it("liczby tygodnia, zgodność wśród dni po terminie, najdłuższy bieg, porównanie z poprzednim", () => {
    const r = weekRecap(week, "2026-11-16", 30);
    expect(r).toMatchObject({
      weekStart: "2026-11-09",
      doneKm: 36.2,
      plannedKm: 40,
      doneSessions: 4,
      plannedSessions: 4,
      // 8 → good, 6/10 → close, 6 → missed, 17/16 → good: 3 z 4
      compliancePct: 75,
      longestKm: 17,
      previousKm: 30,
    });
    expect(r.statuses.map((s) => s.status)).toEqual(["good", "none", "close", "missed", "extra", "skipped", "good"]);
  });

  it("w trakcie tygodnia przyszłe dni nie psują zgodności", () => {
    const r = weekRecap(week, "2026-11-12");
    expect(r.statuses.find((s) => s.date === "2026-11-12")!.status).toBe("pending");
    expect(r.compliancePct).toBe(100);
    expect(weekRecap(week.map((d) => ({ ...d, done: null })), "2026-11-09").compliancePct).toBeNull();
  });
});

describe("weekStreak", () => {
  it("liczy tygodnie z treningiem wstecz; bieżący tydzień bez treningu nie przerywa serii", () => {
    const dates = ["2026-11-03", "2026-10-28", "2026-10-21", "2026-10-07"];
    expect(weekStreak(dates, "2026-11-12")).toBe(3);
    expect(weekStreak([...dates, "2026-11-10"], "2026-11-12")).toBe(4);
    expect(weekStreak([], "2026-11-12")).toBe(0);
  });
});

describe("weekRecovery", () => {
  it("średnie tygodnia na tle norm z 28 dni; norma dopiero od 5 pomiarów", () => {
    const rows = [
      ...Array.from({ length: 6 }, (_, i) => ({ day: `2026-10-${20 + i}`, resting_hr: 48, hrv_ms: 70, sleep_minutes: 420 })),
      { day: "2026-11-09", resting_hr: 52, hrv_ms: 60, sleep_minutes: 390 },
      { day: "2026-11-10", resting_hr: 54, hrv_ms: 58, sleep_minutes: 400 },
      { day: "2026-11-11", resting_hr: 52, hrv_ms: 59, sleep_minutes: 410 },
    ];
    expect(weekRecovery(rows, "2026-11-09")).toEqual({ basedOnDays: 3, rhr: 53, rhrBaseline: 48, hrv: 59, hrvBaseline: 70, sleepH: 6.7 });
    expect(weekRecovery(rows.slice(-3), "2026-11-09")).toMatchObject({ rhrBaseline: null, hrvBaseline: null });
  });

  it("under 3 measured days there is no weekly average and no conclusion (missing days are not bad days)", () => {
    const two = [
      { day: "2026-11-09", resting_hr: 60, hrv_ms: 40, sleep_minutes: 300 },
      { day: "2026-11-10", resting_hr: 62, hrv_ms: 42, sleep_minutes: 310 },
    ];
    expect(weekRecovery(two, "2026-11-09")).toEqual({ basedOnDays: null, rhr: null, rhrBaseline: null, hrv: null, hrvBaseline: null, sleepH: null });
  });

  it("each metric needs its own 3 days; the day count is the smallest shown", () => {
    const rows = [
      { day: "2026-11-09", resting_hr: 50, sleep_minutes: 420 },
      { day: "2026-11-10", resting_hr: 51, sleep_minutes: 420, hrv_ms: 60 },
      { day: "2026-11-11", resting_hr: 52, sleep_minutes: 420 },
      { day: "2026-11-12", resting_hr: 53, sleep_minutes: 420 },
      { day: "2026-11-13", sleep_minutes: 420 },
    ];
    const r = weekRecovery(rows, "2026-11-09");
    expect(r.hrv).toBeNull();
    expect(r.rhr).toBe(52);
    expect(r.sleepH).toBe(7);
    expect(r.basedOnDays).toBe(4);
  });
});

describe("isRecapWindow", () => {
  it("poniedziałek–środa tak, czwartek–niedziela nie", () => {
    expect(isRecapWindow("2026-11-30")).toBe(true); // pn
    expect(isRecapWindow("2026-12-02")).toBe(true); // śr
    expect(isRecapWindow("2026-12-03")).toBe(false); // czw
    expect(isRecapWindow("2026-12-06")).toBe(false); // nd
  });
});

describe("weightChangeKg", () => {
  const start = "2026-11-23";
  it("0 lub 1 pomiar → null", () => {
    expect(weightChangeKg([], start)).toBeNull();
    expect(weightChangeKg([{ day: "2026-11-24", weightKg: 80 }], start)).toBeNull();
  });
  it("ostatni minus pierwszy, także dla danych niesortowanych", () => {
    const rows = [
      { day: "2026-11-29", weightKg: 79.2 },
      { day: "2026-11-23", weightKg: 80.0 },
      { day: "2026-11-26", weightKg: 79.6 },
    ];
    expect(weightChangeKg(rows, start)).toBe(-0.8);
    expect(weightChangeKg([...rows].reverse(), start)).toBe(-0.8);
  });
  it("pomija dni spoza tygodnia i pomiary bez wagi; zaokrągla do 0,1", () => {
    const rows = [
      { day: "2026-11-22", weightKg: 90 },
      { day: "2026-11-23", weightKg: 80.04 },
      { day: "2026-11-25", weightKg: null },
      { day: "2026-11-28", weightKg: 80.26 },
      { day: "2026-11-30", weightKg: 70 },
    ];
    expect(weightChangeKg(rows, start)).toBe(0.2);
  });
  it("brak zmiany to 0, nie -0", () => {
    const r = weightChangeKg([{ day: "2026-11-23", weightKg: 80 }, { day: "2026-11-24", weightKg: 80 }], start);
    expect(Object.is(r, 0)).toBe(true);
  });
});

describe("forgivingStreak", () => {
  // poniedziałki: 2026-11-30 = bieżący tydzień; wcześniejsze co 7 dni
  const mondays = (n: number) => Array.from({ length: n }, (_, i) => addDays("2026-11-23", -7 * i));
  const today = "2026-11-30";

  it("brak treningów → zero", () => {
    expect(forgivingStreak([], today)).toEqual({ weeks: 0, shieldsUsed: 0, shieldAvailable: false });
  });

  it("bez luki zgadza się z weekStreak, a tarcza pojawia się po 4 tygodniach", () => {
    const dates = [...mondays(4), today];
    expect(forgivingStreak(dates, today)).toEqual({ weeks: 5, shieldsUsed: 0, shieldAvailable: true });
    expect(forgivingStreak(mondays(3), today)).toEqual({ weeks: 3, shieldsUsed: 0, shieldAvailable: false });
    expect(weekStreak(dates, today)).toBe(5);
  });

  it("bieżący tydzień bez treningu nie przerywa serii", () => {
    expect(forgivingStreak(mondays(2), today).weeks).toBe(2);
  });

  it("pusty tydzień bez tarczy kończy serię", () => {
    const dates = [addDays("2026-11-23", -14), addDays("2026-11-23", -21)]; // luka w tygodniu 11-23 i 11-16
    expect(forgivingStreak(dates, today)).toEqual({ weeks: 0, shieldsUsed: 0, shieldAvailable: false });
  });

  it("tarcza ratuje jeden pusty tydzień, drugi pod rząd już nie", () => {
    const four = [28, 21, 14, 7].map((k) => addDays(today, -k)); // 4 tygodnie: 11-02 … 11-23
    // po czterech tygodniach pusty tydzień 11-30 jest bieżący, więc nic nie zużywa
    expect(forgivingStreak(four, today)).toEqual({ weeks: 4, shieldsUsed: 0, shieldAvailable: true });
    // tydzień 11-30 pusty, ale już minął (today = 12-07): tarcza zużyta, seria żyje
    expect(forgivingStreak(four, "2026-12-07")).toEqual({ weeks: 4, shieldsUsed: 1, shieldAvailable: false });
    // dwa puste tygodnie pod rząd: seria się kończy
    expect(forgivingStreak(four, "2026-12-14")).toEqual({ weeks: 0, shieldsUsed: 0, shieldAvailable: false });
  });

  it("po użyciu tarczy kolejna wymaga znów 4 tygodni", () => {
    const dates = [28, 21, 14, 7, -7, -14, -21, -28].map((k) => addDays(today, -k)); // luka w tygodniu 11-30
    const r = forgivingStreak(dates, "2027-01-04");
    expect(r).toEqual({ weeks: 8, shieldsUsed: 1, shieldAvailable: true });
  });

  it("początek roku ISO: tydzień przez 1 stycznia liczy się jako jeden", () => {
    // 2026-12-28 (pn) i 2027-01-04 (pn) to kolejne tygodnie; 2027-01-01 leży w tygodniu 12-28
    expect(forgivingStreak(["2026-12-29", "2027-01-01", "2027-01-05"], "2027-01-06")).toEqual({
      weeks: 2,
      shieldsUsed: 0,
      shieldAvailable: false,
    });
  });

  it("daty z przyszłości są ignorowane", () => {
    expect(forgivingStreak(["2026-12-20"], today).weeks).toBe(0);
  });
});

describe("streakSummary", () => {
  const today = "2026-12-09";
  it("brak aktywności: none", () => {
    expect(streakSummary([], today)).toEqual({ weeks: 0, shieldsUsed: 0, shieldAvailable: false, kind: "none" });
  });
  it("trwająca seria: running z tarczą", () => {
    const dates = ["2026-11-10", "2026-11-17", "2026-11-24", "2026-12-01"];
    expect(streakSummary(dates, today)).toMatchObject({ kind: "running", weeks: 4, shieldAvailable: true });
  });
  it("przerwa dłuższa niż tarcza: comeback, nigdy zero bez zaproszenia", () => {
    expect(streakSummary(["2026-09-01"], today)).toMatchObject({ kind: "comeback", weeks: 0 });
  });
  it("aktywność z przyszłości nie liczy się jako przeszłość", () => {
    expect(streakSummary(["2027-01-05"], today).kind).toBe("none");
  });
});

describe("weekConsistency", () => {
  const today = "2026-12-09"; // środa; tydzień od 2026-12-07
  it("brak danych albo tylko bieżący tydzień: za mało", () => {
    expect(weekConsistency([], today)).toEqual({ current: 0, longest: 0, last12: 0, missedLastWeek: false, enough: false });
    expect(weekConsistency(["2026-12-08"], today).enough).toBe(false);
  });
  it("seria bieżąca i najdłuższa", () => {
    const dates = ["2026-10-06", "2026-10-13", "2026-10-20", "2026-10-27", "2026-12-01", "2026-12-08"];
    expect(weekConsistency(dates, today)).toMatchObject({ current: 2, longest: 4, last12: 6, enough: true, missedLastWeek: false });
  });
  it("pusty poprzedni tydzień: neutralna flaga, seria bieżąca 0 lub trwa od bieżącego", () => {
    const r = weekConsistency(["2026-11-20", "2026-12-08"], today);
    expect(r.missedLastWeek).toBe(true);
    expect(r.current).toBe(1);
    expect(r.longest).toBe(1);
  });
  it("pusty bieżący tydzień nie przerywa serii", () => {
    expect(weekConsistency(["2026-11-24", "2026-12-01"], today)).toMatchObject({ current: 2, missedLastWeek: false });
  });
  it("zmiana czasu (koniec marca i października) nie psuje liczenia tygodni", () => {
    expect(weekConsistency(["2026-03-17", "2026-03-24", "2026-03-31"], "2026-04-02")).toMatchObject({ current: 3, longest: 3 });
    expect(weekConsistency(["2026-10-20", "2026-10-27", "2026-11-03"], "2026-11-04")).toMatchObject({ current: 3, longest: 3 });
  });
  it("przełom roku: 29.12 i 5.01 to kolejne tygodnie", () => {
    expect(weekConsistency(["2026-12-29", "2027-01-05"], "2027-01-06")).toMatchObject({ current: 2, longest: 2, last12: 2 });
  });
  it("daty z przyszłości są ignorowane", () => {
    expect(weekConsistency(["2027-02-01"], today)).toMatchObject({ longest: 0, enough: false });
  });
});

describe("streakShieldNote", () => {
  it("picks the note for each streak state", () => {
    const base = { weeks: 3, shieldsUsed: 0, shieldAvailable: false, kind: "running" as const };
    expect(streakShieldNote(base)).toBe("plain");
    expect(streakShieldNote({ ...base, shieldAvailable: true })).toBe("ready");
    expect(streakShieldNote({ ...base, shieldsUsed: 2 })).toBe("used");
    expect(streakShieldNote({ ...base, weeks: 0, kind: "comeback" })).toBe("comeback");
  });
});

describe("streakExplainer", () => {
  const today = "2026-12-09";
  it("hidden tile: no explainer", () => {
    expect(streakExplainer(streakSummary([], today))).toBeNull();
  });
  it("running with a waiting shield", () => {
    const dates = ["2026-11-10", "2026-11-17", "2026-11-24", "2026-12-01"];
    expect(streakExplainer(streakSummary(dates, today))).toEqual({ shieldEvery: SHIELD_EVERY_WEEKS, lines: ["rule", "shieldReady", "currentWeek"] });
  });
  it("running, shield not earned yet", () => {
    expect(streakExplainer(streakSummary(["2026-12-01"], today))?.lines).toEqual(["rule", "shieldNone", "currentWeek"]);
  });
  it("running, shield already used", () => {
    // 4 weeks earn a shield, an empty week spends it, then the streak continues
    const dates = ["2026-10-13", "2026-10-20", "2026-10-27", "2026-11-03", "2026-11-17", "2026-11-24", "2026-12-01"];
    const summary = streakSummary(dates, today);
    expect(summary.shieldsUsed).toBeGreaterThan(0);
    expect(streakExplainer(summary)?.lines).toContain("shieldUsed");
  });
  it("comeback wording invites, never counts zero", () => {
    expect(streakExplainer(streakSummary(["2026-09-01"], today))?.lines).toEqual(["comebackStart", "rule"]);
  });
});

describe("lastWeekRecapView", () => {
  const mon = "2026-12-07";
  const start = lastWeekStart(mon);
  const days = (runKm: number[], planKm: number[]): RecapDay[] =>
    Array.from({ length: 7 }, (_, i) => ({
      date: addDays(start, i),
      planned: planKm[i] ? plan(planKm[i]!) : null,
      done: runKm[i] ? done(runKm[i]!) : null,
    }));
  const base = { today: mon, weekBeforeKm: 20, activeDates: [addDays(start, 1)], wellness: null };

  it("covers the previous Monday-Sunday and is shown only Monday to Wednesday", () => {
    expect(start).toBe("2026-11-30");
    expect(lastWeekRecapView({ ...base, today: "2026-12-10", days: days([5], [5]) })).toBeNull();
    expect(lastWeekRecapView({ ...base, today: "2026-12-09", days: days([5], [5]) })).not.toBeNull();
    expect(lastWeekRecapView({ ...base, days: days([5], [5]) })?.recap.doneKm).toBe(5);
  });

  it("is hidden when last week had neither a plan nor a run", () => {
    expect(lastWeekRecapView({ ...base, days: days([], []) })).toBeNull();
  });

  it("picks the hint from compliance and resting HR", () => {
    expect(lastWeekRecapView({ ...base, days: days([1, 0], [10, 10]) })?.hint).toBe("low");
    expect(lastWeekRecapView({ ...base, days: days([10, 10], [10, 10]) })?.hint).toBe("good");
    expect(lastWeekRecapView({ ...base, days: days([10, 10, 10], [10, 10, 10, 10]) })?.hint).toBeNull();
  });

  it("without the health consent (wellness null) shows no recovery or weight", () => {
    const v = lastWeekRecapView({ ...base, days: days([5], [5]) });
    expect(v?.recovery).toBeNull();
    expect(v?.weightChangeKg).toBeNull();
  });

  it("with consent computes weight change and recovery from the rows", () => {
    const wellness = [
      { day: addDays(start, 0), weight_kg: 70.4, resting_hr: 50, sleep_minutes: 420 },
      { day: addDays(start, 6), weight_kg: 70.0, resting_hr: 52, sleep_minutes: 450 },
    ];
    const v = lastWeekRecapView({ ...base, days: days([5], [5]), wellness });
    expect(v?.weightChangeKg).toBe(-0.4);
    expect(v?.recovery).not.toBeNull();
  });

  it("flags a resting HR 5+ bpm above the personal baseline", () => {
    const wellness = [
      ...Array.from({ length: 21 }, (_, i) => ({ day: addDays(start, -1 - i), resting_hr: 50 })),
      ...Array.from({ length: 5 }, (_, i) => ({ day: addDays(start, i), resting_hr: 58 })),
    ];
    const v = lastWeekRecapView({ ...base, days: days([10, 10, 10], [10, 10, 10, 10]), wellness });
    expect(v?.hint).toBe("rhrUp");
  });
});

describe("complianceMark", () => {
  it("gives each judged status a distinct shape and unjudged days none", () => {
    expect(complianceMark("good")).toBe("✓");
    expect(complianceMark("close")).toBe("≈");
    expect(complianceMark("extra")).toBe("+");
    expect(complianceMark("off")).toBe("✕");
    expect(complianceMark("missed")).toBe("✕");
    for (const s of ["pending", "skipped", "none"] as const) expect(complianceMark(s)).toBe("");
  });
});
