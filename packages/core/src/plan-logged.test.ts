import { describe, expect, it } from "vitest";
import type { AdaptDay } from "./plan-adapt";
import { weeklyAdherence } from "./plan-adherence";
import { withLoggedRuns } from "./plan-logged";
import { weekRecap } from "./week-recap";
import { weekConsistency } from "./week-consistency";

// Monday 7.12.2026 … Sunday 13.12.2026; four planned 8 km runs.
const day = (id: string, date: string, status: AdaptDay["status"] = "planned", extra: Partial<AdaptDay> = {}): AdaptDay => ({
  id, date, unit: "E1", distanceKm: 8, durationS: 0, kind: "run", status, ...extra,
});
const plan = [day("mon", "2026-12-07"), day("wed", "2026-12-09"), day("fri", "2026-12-11"), day("sun", "2026-12-13")];
const statusOf = (days: AdaptDay[], id: string) => days.find((d) => d.id === id)?.status;

describe("withLoggedRuns (#2130)", () => {
  it("manual mark only: unchanged", () => {
    const marked = [day("mon", "2026-12-07", "done"), day("wed", "2026-12-09", "skipped")];
    expect(withLoggedRuns(marked, [])).toEqual(marked);
  });

  it("logged run only: a planned day becomes done (in band) or changed (other amount)", () => {
    const out = withLoggedRuns(plan, [
      { date: "2026-12-07", distanceKm: 8.2 },
      { date: "2026-12-09", distanceKm: 15.6 },
      { date: "2026-12-12", distanceKm: 5 }, // no plan that day: nothing to mark
    ]);
    expect(statusOf(out, "mon")).toBe("done");
    expect(statusOf(out, "wed")).toBe("changed");
    expect(statusOf(out, "fri")).toBe("planned");
    expect(out).toHaveLength(4);
  });

  it("both: the user's mark wins; a skipped day stays skipped even with a run", () => {
    const out = withLoggedRuns([day("mon", "2026-12-07", "changed"), day("wed", "2026-12-09", "skipped")], [
      { date: "2026-12-07", distanceKm: 8 },
      { date: "2026-12-09", distanceKm: 8 },
    ]);
    expect(statusOf(out, "mon")).toBe("changed");
    expect(statusOf(out, "wed")).toBe("skipped");
  });

  it("neither: nothing changes; empty or invalid runs are ignored", () => {
    const out = withLoggedRuns(plan, [{ date: "2026-12-07", distanceKm: 0 }, { date: "2026-12-09", distanceKm: Number.NaN }]);
    expect(out.map((d) => d.status)).toEqual(["planned", "planned", "planned", "planned"]);
  });

  it("sums several runs on one day and matches a duration-only plan by time", () => {
    const out = withLoggedRuns([day("t", "2026-12-07", "planned", { distanceKm: 0, durationS: 3600 })], [
      { date: "2026-12-07", distanceKm: 5, durationS: 1800 },
      { date: "2026-12-07", distanceKm: 5, durationS: 1700 },
    ]);
    expect(statusOf(out, "t")).toBe("done");
  });

  it("two entries on one date are compared with the day's total plan (review on #2155)", () => {
    const am = day("am", "2026-12-08", "planned", { distanceKm: 6 });
    const pm = day("pm", "2026-12-08", "planned", { distanceKm: 6 });
    // One 4 km run for a 12 km day (33 %): off → not both done (before the fix each 6 km entry matched it).
    expect(withLoggedRuns([am, pm], [{ date: "2026-12-08", distanceKm: 4 }]).map((d) => d.status)).toEqual(["changed", "changed"]);
    expect(withLoggedRuns([am, pm], [{ date: "2026-12-08", distanceKm: 4 }], { offAs: "planned" }).map((d) => d.status)).toEqual(["planned", "planned"]);
    // 6 + 6 km logged for 6 + 6 km planned: both done.
    expect(withLoggedRuns([am, pm], [{ date: "2026-12-08", distanceKm: 6 }, { date: "2026-12-08", distanceKm: 6 }]).map((d) => d.status)).toEqual(["done", "done"]);
  });

  it("offAs 'planned': a far-off run is not counted as done", () => {
    const out = withLoggedRuns(plan, [{ date: "2026-12-07", distanceKm: 1.5 }, { date: "2026-12-09", distanceKm: 8 }], { offAs: "planned" });
    expect(out.map((d) => d.status)).toEqual(["planned", "done", "planned", "planned"]);
  });

  it("does not mutate the input", () => {
    const copy = structuredClone(plan);
    withLoggedRuns(plan, [{ date: "2026-12-07", distanceKm: 8 }]);
    expect(plan).toEqual(copy);
  });
});

describe("the three cards agree (#2130 scenario)", () => {
  // Three of four planned runs logged, none ticked "Zrobione".
  const runs = [
    { date: "2026-12-07", distanceKm: 8, durationS: 2700 },
    { date: "2026-12-09", distanceKm: 8.4, durationS: 2800 },
    { date: "2026-12-13", distanceKm: 7.5, durationS: 2600 },
  ];

  it("last-week recap says 3 of 4 and 75%", () => {
    const recap = weekRecap(
      plan.map((d) => ({ date: d.date, planned: { distanceKm: d.distanceKm, durationS: 0 }, done: runs.find((r) => r.date === d.date) ?? null })),
      "2026-12-14",
    );
    expect(recap.doneSessions).toBe(3);
    expect(recap.plannedSessions).toBe(4);
    expect(recap.compliancePct).toBe(75);
  });

  it("short jogs on every planned day: recap 0 %, and the proposal agrees (review on #2155)", () => {
    const jogs = plan.map((d) => ({ date: d.date, distanceKm: 1.5, durationS: 600 }));
    const recap = weekRecap(plan.map((d) => ({ date: d.date, planned: { distanceKm: 8, durationS: 0 }, done: jogs.find((r) => r.date === d.date) ?? null })), "2026-12-14");
    expect(recap.compliancePct).toBe(0);
    const w = weeklyAdherence(plan, { weekOf: "2026-12-09", runs: jogs });
    expect(w.completion).toBe(0);
    expect(w.next.code).toBe("REDUCE_LOAD");
  });

  it("weekly adherence counts the same three and does not propose shorter runs", () => {
    const without = weeklyAdherence(plan, { weekOf: "2026-12-09" });
    expect(without.next.code).toBe("REDUCE_LOAD"); // the bug: logged runs ignored
    const w = weeklyAdherence(plan, { weekOf: "2026-12-09", runs });
    expect(w.counts.done + w.counts.changed).toBe(3);
    expect(w.completion).toBe(0.75);
    expect(w.next.code).not.toBe("REDUCE_LOAD");
  });

  it("this-week consistency (Trends) shows the logged day as done, not 'bez wpisu'", () => {
    const c = weekConsistency(plan, { weekOf: "2026-12-09", today: "2026-12-10", runs: runs.filter((r) => r.date <= "2026-12-10") })!;
    expect(c.sessions.find((s) => s.id === "mon")?.state).toBe("done");
    expect(c.sessions.find((s) => s.id === "wed")?.state).toBe("done");
    expect(c.finished).toBe(2);
    expect(c.counts.missed).toBe(0);
  });
});
