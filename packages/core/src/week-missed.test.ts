import { describe, expect, it } from "vitest";
import { adaptForFeeling, type AdaptDay } from "./plan-adapt";
import { plannedMoveChange, plannedMoveOptions, chosenMoveChange, loggedRunDates, missedSentenceKind, missedSuggestion, moveOptions, weekMissed } from "./week-missed";

// 2026-12-07 is a Monday. S1 = interval session (quality), E1 = easy run; check catalog codes used elsewhere.
const day = (id: string, date: string, unit: string | null, status: AdaptDay["status"] = "planned", distanceKm = 8): AdaptDay => ({
  id,
  date,
  unit,
  distanceKm,
  durationS: 0,
  kind: "run",
  status,
});

describe("weekMissed", () => {
  it("is empty when nothing has passed or everything is done", () => {
    expect(weekMissed([day("a", "2026-12-07", "E1")], { today: "2026-12-07" })).toEqual([]);
    expect(weekMissed([day("a", "2026-12-07", "E1", "done")], { today: "2026-12-09" })).toEqual([]);
    expect(weekMissed([], { today: "2026-12-09" })).toEqual([]);
  });

  it("lists a missed easy run with date and distance and a let-go suggestion", () => {
    const r = weekMissed([day("a", "2026-12-07", "E1", "planned", 7.25)], { today: "2026-12-09" });
    expect(r).toEqual([{ id: "a", date: "2026-12-07", distanceKm: 7.3, durationS: 0, action: "skip", toDate: null, reason: "missedEasy" }]);
  });

  it("does not count a day with a logged run", () => {
    expect(weekMissed([day("a", "2026-12-07", "E1")], { today: "2026-12-09", doneDates: ["2026-12-07"] })).toEqual([]);
  });

  it("ignores other weeks and skipped days", () => {
    const days = [day("old", "2026-11-30", "E1"), day("s", "2026-12-07", "E1", "skipped")];
    expect(weekMissed(days, { today: "2026-12-09" })).toEqual([]);
  });

  it("suggests moving a missed key session to a free day, with the date", () => {
    const r = weekMissed([day("q", "2026-12-07", "K3")], { today: "2026-12-09" });
    expect(r).toHaveLength(1);
    expect(r[0]!.action === "move" ? r[0]!.toDate : "skip").toBe("2026-12-09");
  });

  it("lets a key session go when the rest of the week has no safe day", () => {
    const days = [day("q", "2026-12-07", "K3"), day("h1", "2026-12-09", "K3"), day("h2", "2026-12-11", "K3"), day("e", "2026-12-10", "E1"), day("e2", "2026-12-12", "E1"), day("e3", "2026-12-13", "E1")];
    const r = weekMissed(days, { today: "2026-12-09" });
    expect(r[0]).toMatchObject({ id: "q", action: "skip", reason: "missedDrop" });
  });

  it("picks the same sentence kind for web and phone", () => {
    expect(missedSentenceKind({ distanceKm: 7.3, toDate: "2026-12-09" })).toBe("move");
    expect(missedSentenceKind({ distanceKm: 7.3, toDate: null })).toBe("skip");
    expect(missedSentenceKind({ distanceKm: 0, toDate: "2026-12-09" })).toBe("moveTime");
    expect(missedSentenceKind({ distanceKm: 0, toDate: null })).toBe("time");
  });

  it("counts only runs with distance or time as logged", () => {
    const runs = [
      { date: "2026-12-07", distanceKm: 5, durationS: 0 },
      { date: "2026-12-08", distanceKm: 0, durationS: 1800 },
      { date: "2026-12-09", distanceKm: 0, durationS: 0 },
    ];
    expect(loggedRunDates(runs)).toEqual(["2026-12-07", "2026-12-08"]);
  });
});

describe("moveOptions", () => {
  const race = (id: string, date: string): AdaptDay => ({ ...day(id, date, null), kind: "race" });

  it("lists free days from today to Sunday, ok first, never a day with a session or race", () => {
    // Mon missed key session; Wed E1, Sat race. Today = Tue.
    const days = [day("q", "2026-12-07", "K3"), day("e", "2026-12-09", "E1"), race("r", "2026-12-12")];
    const o = moveOptions(days, { today: "2026-12-08" });
    expect(o.map((x) => x.date)).not.toContain("2026-12-09");
    expect(o.map((x) => x.date)).not.toContain("2026-12-12");
    expect(o).toEqual([
      { date: "2026-12-08", flag: "ok" },
      { date: "2026-12-10", flag: "ok" },
      { date: "2026-12-11", flag: "adjacent-hard" },
      { date: "2026-12-13", flag: "adjacent-hard" },
    ]);
  });

  it("flags days next to a planned or done hard session", () => {
    const days = [day("l", "2026-12-10", "K3"), day("d", "2026-12-07", "K3", "done")];
    const o = moveOptions(days, { today: "2026-12-08" });
    expect(o.find((x) => x.date === "2026-12-08")!.flag).toBe("adjacent-hard"); // after a done quality day
    expect(o.find((x) => x.date === "2026-12-09")!.flag).toBe("adjacent-hard"); // before a planned one
    expect(o.find((x) => x.date === "2026-12-12")!.flag).toBe("ok");
  });

  it("does not treat a missed (not done) hard session as tiring", () => {
    const o = moveOptions([day("q", "2026-12-07", "K3")], { today: "2026-12-08" });
    expect(o.every((x) => x.flag === "ok")).toBe(true);
  });

  it("returns all free days flagged when every one is next to a hard day", () => {
    const days = [day("a", "2026-12-09", "K3"), day("b", "2026-12-11", "K3"), day("c", "2026-12-13", "K3")];
    const o = moveOptions(days, { today: "2026-12-08" });
    expect(o.map((x) => x.date)).toEqual(["2026-12-08", "2026-12-10", "2026-12-12"]);
    expect(o.every((x) => x.flag === "adjacent-hard")).toBe(true);
  });

  it("is empty when no free day is left and ignores skipped plan days as occupying", () => {
    expect(moveOptions([day("a", "2026-12-13", "E1")], { today: "2026-12-13" })).toEqual([]);
    expect(moveOptions([day("a", "2026-12-13", "E1", "skipped")], { today: "2026-12-13" })).toEqual([{ date: "2026-12-13", flag: "ok" }]);
  });

  it("leaves the weekMissed suggestion unchanged (regression)", () => {
    const r = weekMissed([day("q", "2026-12-07", "K3")], { today: "2026-12-09" });
    expect(r[0]!.action).toBe("move");
  });
});

describe("chosenMoveChange", () => {
  const options = [
    { date: "2026-12-09", flag: "ok" as const },
    { date: "2026-12-11", flag: "adjacent-hard" as const },
  ];
  it("builds a move for an offered day, including a flagged one", () => {
    expect(chosenMoveChange("a", "2026-12-07", "2026-12-09", options)).toEqual({ id: "a", date: "2026-12-07", action: "move", toDate: "2026-12-09", reason: "missedMove" });
    expect(chosenMoveChange("a", "2026-12-07", "2026-12-11", options)?.action).toBe("move");
  });
  it("refuses a day that is not offered", () => {
    expect(chosenMoveChange("a", "2026-12-07", "2026-12-10", options)).toBeNull();
    expect(chosenMoveChange("a", "2026-12-07", "2026-12-09", [])).toBeNull();
  });
});

describe("plannedMoveOptions", () => {
  // Monday 2026-12-07 .. Sunday 2026-12-13
  it("offers free days from today to Sunday and never the session's own day", () => {
    const days = [day("e", "2026-12-10", "E1")];
    const o = plannedMoveOptions(days, { id: "e", today: "2026-12-08" });
    expect(o.map((x) => x.date)).toEqual(["2026-12-08", "2026-12-09", "2026-12-11", "2026-12-12", "2026-12-13"]);
    expect(o.every((x) => x.flag === "ok")).toBe(true);
  });

  it("does not offer days with another session", () => {
    const days = [day("e", "2026-12-10", "E1"), day("o", "2026-12-11", "E1")];
    expect(plannedMoveOptions(days, { id: "e", today: "2026-12-08" }).map((x) => x.date)).not.toContain("2026-12-11");
  });

  it("flags a hard session placed next to another hard one, and lists ok days first", () => {
    const days = [day("q", "2026-12-10", "K3"), day("l", "2026-12-12", "K5")];
    const o = plannedMoveOptions(days, { id: "q", today: "2026-12-08" });
    expect(o.find((x) => x.date === "2026-12-11")?.flag).toBe("adjacent-hard");
    expect(o.find((x) => x.date === "2026-12-13")?.flag).toBe("adjacent-hard");
    expect(o.find((x) => x.date === "2026-12-09")?.flag).toBe("ok");
    expect(o[0]!.flag).toBe("ok");
    expect(o.at(-1)!.flag).toBe("adjacent-hard");
  });

  it("does not count the old day of the moved session as a neighbour", () => {
    // moving the only hard session from Thu to Fri: Thu becomes empty, so Fri is fine
    const days = [day("q", "2026-12-10", "K3")];
    expect(plannedMoveOptions(days, { id: "q", today: "2026-12-08" }).find((x) => x.date === "2026-12-11")?.flag).toBe("ok");
  });

  it("does not flag an easy run next to a hard day", () => {
    const days = [day("e", "2026-12-09", "E1"), day("q", "2026-12-11", "K3")];
    expect(plannedMoveOptions(days, { id: "e", today: "2026-12-08" }).find((x) => x.date === "2026-12-10")?.flag).toBe("ok");
  });

  it("counts a hard session really done earlier this week as a neighbour", () => {
    const days = [day("d", "2026-12-08", "K3", "done"), day("q", "2026-12-11", "K3")];
    expect(plannedMoveOptions(days, { id: "q", today: "2026-12-09" }).find((x) => x.date === "2026-12-09")?.flag).toBe("adjacent-hard");
  });

  it("is empty for done, skipped, past or unknown sessions", () => {
    const today = "2026-12-09";
    expect(plannedMoveOptions([day("a", "2026-12-10", "E1", "done")], { id: "a", today })).toEqual([]);
    expect(plannedMoveOptions([day("a", "2026-12-10", "E1", "skipped")], { id: "a", today })).toEqual([]);
    expect(plannedMoveOptions([day("a", "2026-12-08", "E1")], { id: "a", today })).toEqual([]);
    expect(plannedMoveOptions([], { id: "zzz", today })).toEqual([]);
  });

  it("offers the free days of the session's own week when that week is still ahead", () => {
    const days = [day("a", "2026-12-15", "E1"), day("b", "2026-12-17", "E1"), day("now", "2026-12-10", "E1")];
    expect(plannedMoveOptions(days, { id: "a", today: "2026-12-09" }).map((x) => x.date)).toEqual(["2026-12-14", "2026-12-16", "2026-12-18", "2026-12-19", "2026-12-20"]);
  });

  it("looks at the Sunday before a later week for a hard session", () => {
    const days = [day("long", "2026-12-13", "K3"), day("q", "2026-12-16", "K3")];
    expect(plannedMoveOptions(days, { id: "q", today: "2026-12-09" }).find((x) => x.date === "2026-12-14")?.flag).toBe("adjacent-hard");
  });

  it("is empty on Sunday for a session that has no later day (week boundary)", () => {
    expect(plannedMoveOptions([day("a", "2026-12-13", "E1")], { id: "a", today: "2026-12-13" })).toEqual([]);
  });

  it("builds the change only for an offered date, with the plannedMove reason", () => {
    const days = [day("e", "2026-12-10", "E1")];
    const o = plannedMoveOptions(days, { id: "e", today: "2026-12-08" });
    expect(plannedMoveChange("e", "2026-12-10", "2026-12-11", o)).toEqual({ id: "e", date: "2026-12-10", action: "move", toDate: "2026-12-11", reason: "plannedMove" });
    expect(plannedMoveChange("e", "2026-12-10", "2026-12-10", o)).toBeNull();
    expect(plannedMoveChange("e", "2026-12-10", "2026-12-20", o)).toBeNull();
  });
});

describe("missedSuggestion", () => {
  const race = (id: string, date: string): AdaptDay => ({ ...day(id, date, null), kind: "race" });
  const at = (days: AdaptDay[], today: string, extra: Partial<Parameters<typeof missedSuggestion>[1]> = {}) => missedSuggestion(days, { today, doneDates: [], ...extra });

  it("asks about the key session first, otherwise the most recent one", () => {
    const days = [day("q", "2026-12-07", "K3"), day("e", "2026-12-08", "E1")];
    expect(at(days, "2026-12-09")).toEqual({ id: "q", date: "2026-12-07", toDate: "2026-12-09", raceWeek: false });
    expect(at([day("e1", "2026-12-07", "E1"), day("e2", "2026-12-08", "E1")], "2026-12-09")).toMatchObject({ id: "e2", toDate: "2026-12-09" });
  });

  it("is silent when nothing was missed, it was logged, or the runner has already answered", () => {
    const days = [day("q", "2026-12-07", "K3")];
    expect(at(days, "2026-12-07")).toBeNull();
    expect(at(days, "2026-12-08", { doneDates: ["2026-12-07"] })).toBeNull();
    expect(at(days, "2026-12-09", { answeredOn: "2026-12-08" })).toBeNull();
    // Missed on the day of the answer or later: a new question.
    expect(at([...days, day("t", "2026-12-08", "K3")], "2026-12-09", { answeredOn: "2026-12-08" })).toMatchObject({ id: "t" });
  });

  it.each(["ill", "pain"] as const)("proposes nothing in the days given up for a rest: %s", (feeling) => {
    // Friday has no session of its own, yet it lies inside the break.
    const days = [day("q", "2026-12-07", "K3"), ...["2026-12-09", "2026-12-10", "2026-12-12", "2026-12-13"].map((d) => day(d, d, "E1"))];
    const skipped = new Set(adaptForFeeling(days, { today: "2026-12-09", reason: feeling, days: 5 }).flatMap((c) => (c.action === "skip" ? [c.id] : [])));
    expect(skipped.size).toBe(4);
    const after = days.map((d) => (skipped.has(d.id) ? { ...d, status: "skipped" as const } : d));
    expect(at(after, "2026-12-09")).toMatchObject({ id: "q", toDate: null });
    expect(at(after, "2026-12-11")).toMatchObject({ id: "q", toDate: null });
  });

  it("starts from tomorrow when today is for rest, for an easy run too", () => {
    for (const unit of ["K3", "E1"]) {
      const days = [day("q", "2026-12-07", unit)];
      expect(at(days, "2026-12-09")?.toDate).toBe("2026-12-09");
      expect(at(days, "2026-12-09", { notToday: true })?.toDate).toBe("2026-12-10");
    }
  });

  it("a hard session never lands next to another hard day; an easy run may", () => {
    const rest = [day("h", "2026-12-10", "K3"), day("l", "2026-12-12", "D1")];
    expect(at([day("q", "2026-12-07", "K3"), ...rest], "2026-12-09")).toMatchObject({ id: "q", toDate: null });
    expect(at([day("e", "2026-12-07", "E1"), ...rest], "2026-12-09")).toMatchObject({ id: "e", toDate: "2026-12-09" });
  });

  it("does not move anything in the race week or just before a race", () => {
    const missed = day("q", "2026-12-07", "K3");
    expect(at([missed, race("r", "2026-12-13")], "2026-12-08")).toMatchObject({ toDate: null, raceWeek: true });
    expect(at([missed], "2026-12-08", { raceDates: ["2026-12-14"] })).toMatchObject({ toDate: null, raceWeek: true });
    // Raced earlier this week: the week stays easy too.
    expect(at([missed], "2026-12-09", { raceDates: ["2026-12-08"] })).toMatchObject({ toDate: null, raceWeek: true });
    expect(at([missed], "2026-12-08", { raceDates: ["2026-12-20"] })).toMatchObject({ toDate: "2026-12-08", raceWeek: false });
  });

  it("does not fill the week up: at most four training days in a row, also into the next week", () => {
    const run = (date: string, status: AdaptDay["status"] = "planned") => day(date, date, "E1", status);
    // Missed Tuesday, free Friday between Wed-Thu and Sat-Sun: five in a row.
    const full = [day("q", "2026-12-08", "E1"), run("2026-12-09"), run("2026-12-10"), run("2026-12-12"), run("2026-12-13")];
    expect(at(full, "2026-12-09")).toMatchObject({ toDate: null, raceWeek: false });
    expect(at(full.filter((d) => d.date !== "2026-12-13"), "2026-12-09")).toMatchObject({ toDate: "2026-12-11" });
    const intoNext = [day("q", "2026-12-12", "E1"), run("2026-12-14"), run("2026-12-15"), run("2026-12-16"), run("2026-12-17")];
    expect(at(intoNext, "2026-12-13")).toMatchObject({ toDate: null });
  });

  it("never offers a day already run on, a day of the next week or more than two days ahead", () => {
    expect(at([day("q", "2026-12-07", "E1")], "2026-12-08", { doneDates: ["2026-12-08"] })).toMatchObject({ toDate: "2026-12-09" });
    expect(at([day("q", "2026-12-07", "E1")], "2026-12-08", { busyDates: ["2026-12-08"] })).toMatchObject({ toDate: "2026-12-09" });
    expect(at([day("q", "2026-12-12", "K3"), day("s", "2026-12-13", "E1")], "2026-12-13")).toMatchObject({ toDate: null });
    const busy = ["2026-12-08", "2026-12-09", "2026-12-10"].map((d) => day(d, d, "E1"));
    expect(at([day("q", "2026-12-07", "K3"), ...busy], "2026-12-08")).toMatchObject({ toDate: null });
  });

  it("works across the clock change (Sunday 25 October 2026)", () => {
    expect(at([day("q", "2026-10-23", "E1")], "2026-10-24")).toMatchObject({ toDate: "2026-10-24" });
    expect(at([day("q", "2026-10-24", "E1"), day("n", "2026-10-26", "E1")], "2026-10-25")).toMatchObject({ toDate: "2026-10-25" });
  });
});
