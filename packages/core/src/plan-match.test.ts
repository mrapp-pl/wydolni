import { describe, expect, it } from "vitest";
import type { AdaptDay } from "./plan-adapt";
import { matchPlannedSession, matchRunsToPlan } from "./plan-match";

const MON = "2026-12-07";
const TUE = "2026-12-08";
const WED = "2026-12-09";
const day = (id: string, date: string, distanceKm: number, over: Partial<AdaptDay> = {}): AdaptDay => ({
  id,
  date,
  unit: null,
  distanceKm,
  durationS: 0,
  kind: "run",
  status: "planned",
  ...over,
});
const run = (date: string, distanceKm: number, durationS = 0) => ({ date, distanceKm, durationS });
const idOf = (...args: Parameters<typeof matchPlannedSession<AdaptDay>>) => matchPlannedSession(...args)?.session.id ?? null;

describe("matchPlannedSession", () => {
  it("picks the closest session when the day has two", () => {
    const plan = [day("a", TUE, 5), day("b", TUE, 10)];
    expect(idOf(run(TUE, 9.6), plan)).toBe("b");
    expect(idOf(run(TUE, 5.4), plan)).toBe("a");
  });

  it("the second run of the day goes to the session that is still free", () => {
    const plan = [day("a", TUE, 6), day("b", TUE, 7)];
    expect(idOf(run(TUE, 6.1), plan)).toBe("a");
    expect(idOf(run(TUE, 6.1), plan, { taken: new Set(["a"]) })).toBe("b");
    expect(idOf(run(TUE, 6.1), plan, { taken: new Set(["a", "b"]) })).toBeNull();
  });

  it("returns null out of tolerance, but allows a small absolute gap on short sessions", () => {
    expect(idOf(run(TUE, 20), [day("a", TUE, 10)])).toBeNull();
    expect(idOf(run(TUE, 3), [day("a", TUE, 10)])).toBeNull();
    expect(idOf(run(TUE, 4.2), [day("a", TUE, 3.5)])).toBe("a");
  });

  it("matches a session given in time, and a treadmill run whose distance is off by its time", () => {
    expect(idOf(run(TUE, 5.1, 1900), [day("t", TUE, 0, { durationS: 1920 })])).toBe("t");
    const planned = [day("d", TUE, 10, { durationS: 3300 })];
    expect(idOf(run(TUE, 6.5, 3240), planned)).toBe("d");
    expect(idOf(run(TUE, 0, 3240), planned)).toBe("d");
    expect(idOf(run(TUE, 6.5, 1200), planned)).toBeNull();
  });

  it("finds a session done a day later or earlier, the same day always first", () => {
    const plan = [day("mon", MON, 8), day("tue", TUE, 9), day("wed", WED, 8)];
    expect(matchPlannedSession(run(TUE, 8), plan)).toMatchObject({ session: { id: "tue" }, dayShift: 0 });
    expect(matchPlannedSession(run(TUE, 8), [plan[0]!, plan[2]!])).toMatchObject({ session: { id: "mon" }, dayShift: -1 });
    expect(matchPlannedSession(run(TUE, 8), [plan[2]!])).toMatchObject({ session: { id: "wed" }, dayShift: 1 });
    expect(matchPlannedSession(run("2026-12-10", 8), [plan[0]!])).toBeNull();
  });

  it("leaves a neighbouring day alone when it has its own run or is ticked", () => {
    expect(idOf(run(TUE, 8), [day("mon", MON, 8)], { busyDates: new Set([MON]) })).toBeNull();
    expect(idOf(run(TUE, 8), [day("mon", MON, 8, { status: "done" })])).toBeNull();
  });

  it("does not take a run on a race day for the session of the day before", () => {
    expect(idOf(run(TUE, 8), [day("mon", MON, 8), day("race", TUE, 10, { kind: "race" })])).toBeNull();
  });

  it("links a session ticked before the import, never a skipped one or a race", () => {
    expect(idOf(run(TUE, 8), [day("done", TUE, 8, { status: "done" })])).toBe("done");
    expect(idOf(run(TUE, 8), [day("skip", TUE, 8, { status: "skipped" }), day("race", TUE, 8, { kind: "race" })])).toBeNull();
  });

  it("nothing to compare = no match; ties are deterministic", () => {
    expect(idOf(run(TUE, 0), [day("a", TUE, 8)])).toBeNull();
    expect(idOf(run(TUE, 10), [])).toBeNull();
    expect(idOf(run(TUE, 10), [day("b", TUE, 10), day("a", TUE, 10)])).toBe("a");
  });
});

describe("matchRunsToPlan", () => {
  it("pairs the closest first, each session and run once, same day only", () => {
    const plan = [day("a", TUE, 10), day("b", TUE, 8), day("c", WED, 8), day("t", MON, 6)];
    const runs = [
      { id: "r1", ...run(TUE, 8.8) },
      { id: "r2", ...run(TUE, 8) },
      { id: "r3", ...run(TUE, 8.1) },
      { id: "r4", ...run(MON, 6) },
    ];
    const got = [...matchRunsToPlan(runs, plan, new Set(["t"]))].map(([id, s]) => [id, s.id]).sort();
    expect(got).toEqual([
      ["r1", "a"],
      ["r2", "b"],
    ]);
  });
});
