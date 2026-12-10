import { describe, expect, it } from "vitest";
import type { StrengthPrescription, StrengthSession } from "./strength";
import { asPlannedLog, formatClockS, numberedSets, pickSessionId, restAfter, restRemainingS, stepValue } from "./strength-athlete";

const rx = (o: Partial<StrengthPrescription> = {}): StrengthPrescription => ({
  id: "p", sessionId: "s", position: 1, exercise: "leg press jednonóż", catalogKey: null, repsText: "8+8", sets: 2, rir: "rir2", tempo: "2011",
  restText: "(30s)150s", loadText: "30kg", coachComment: "", videoUrl: "", optional: false, ...o,
});
const session = (id: string, plannedOn: string | null): StrengthSession => ({ id, programId: "g", week: 1, label: id, position: 1, plannedOn });

describe("numberedSets", () => {
  it("numbers unilateral sets with both sides", () => {
    expect(numberedSets(rx()).map((s) => [s.setNo, s.side])).toEqual([[1, "left"], [1, "right"], [2, "left"], [2, "right"]]);
  });
  it("numbers bilateral sets", () => {
    expect(numberedSets(rx({ repsText: "12", sets: 3 })).map((s) => s.setNo)).toEqual([1, 2, 3]);
  });
});

describe("asPlannedLog / restAfter", () => {
  it("stores planned numbers", () => {
    const [first] = numberedSets(rx());
    expect(asPlannedLog(first!)).toEqual({ set_no: 1, side: "left", reps_done: 8, distance_m: null, load_kg: 30, rir: 2, done: true });
  });
  it("rest between sides after left, between sets otherwise", () => {
    const sets = numberedSets(rx());
    expect(restAfter(rx(), sets[0]!)).toBe(30);
    expect(restAfter(rx(), sets[1]!)).toBe(150);
  });
  it("no rest when none is given", () => {
    expect(restAfter(rx({ restText: "-" }), numberedSets(rx())[0]!)).toBeNull();
  });
});

describe("pickSessionId", () => {
  const empty = (id: string, on: string | null) => ({ session: session(id, on), items: [] });
  it("prefers the session planned for today", () => {
    expect(pickSessionId([empty("a", null), empty("b", "2026-12-10")], "2026-12-10")).toBe("b");
  });
  it("falls back to the first session with pending work", () => {
    const done = { session: session("a", null), items: [{ prescription: rx(), log: { id: "l", prescriptionId: "p", athleteId: "u", status: "skipped" as const, substitute: "", athleteNote: "", coachReply: "", loggedAt: "", sets: [] } }] };
    const open = { session: session("b", null), items: [{ prescription: rx({ id: "q" }), log: null }] };
    expect(pickSessionId([done, open], "2026-12-10")).toBe("b");
  });
  it("returns null without sessions", () => {
    expect(pickSessionId([], "2026-12-10")).toBeNull();
  });
});

describe("stepValue / timer helpers", () => {
  it("steps without float noise and clamps at zero", () => {
    expect(stepValue(20, 2.5, 0)).toBe(22.5);
    expect(stepValue(0.1, 0.2, 0)).toBe(0.3);
    expect(stepValue(1, -2.5, 0)).toBe(0);
    expect(stepValue(null, 1, 8)).toBe(9);
  });
  it("counts remaining seconds", () => {
    expect(restRemainingS(10_500, 10_000)).toBe(1);
    expect(restRemainingS(10_000, 12_000)).toBe(0);
  });
  it("formats m:ss", () => {
    expect(formatClockS(150)).toBe("2:30");
    expect(formatClockS(9)).toBe("0:09");
  });
});
