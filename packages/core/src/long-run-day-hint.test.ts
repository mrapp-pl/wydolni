import { describe, expect, it } from "vitest";
import { longRunDayHint } from "./long-run-day-hint";
import type { Readiness } from "./readiness";

const long = { kind: "run", unit: "D1" } as const;
const easyRun = { kind: "run", unit: "E4" } as const;
const ok = (reasons: Readiness["reasons"]): Readiness => ({ verdict: "normal", reasons, confidence: "ok" });

describe("longRunDayHint (#1894)", () => {
  it("is null when today is not a long-run day", () => {
    expect(longRunDayHint(easyRun, ok(["RHR_HIGH", "HRV_LOW"]))).toBeNull();
    expect(longRunDayHint({ kind: "race", unit: null }, ok(["RHR_HIGH", "HRV_LOW"]))).toBeNull();
    expect(longRunDayHint({ kind: "run", unit: null }, ok(["RHR_HIGH", "HRV_LOW"]))).toBeNull();
    expect(longRunDayHint(null, ok([]))).toBeNull();
    expect(longRunDayHint(undefined, ok([]))).toBeNull();
  });

  it("is null with too little data", () => {
    expect(longRunDayHint(long, null)).toBeNull();
    expect(longRunDayHint(long, { verdict: "easy", reasons: ["RHR_HIGH", "HRV_LOW"], confidence: "low" })).toBeNull();
  });

  it("says go as planned when all signals are fine", () => {
    expect(longRunDayHint(long, ok([]))).toEqual({ kind: "asPlanned", reasons: [] });
  });

  it("never suggests shortening from a single signal", () => {
    expect(longRunDayHint(long, ok(["SLEEP_SHORT"]))).toEqual({ kind: "asPlanned", reasons: [] });
    expect(longRunDayHint(long, ok(["LOAD_SPIKE"]))).toEqual({ kind: "asPlanned", reasons: [] });
  });

  it("suggests shortening with the reasons from two signals", () => {
    expect(longRunDayHint(long, ok(["RHR_HIGH", "SLEEP_SHORT"]))).toEqual({ kind: "considerShortening", reasons: ["RHR_HIGH", "SLEEP_SHORT"] });
    const three = longRunDayHint(long, ok(["RHR_HIGH", "HRV_LOW", "LOAD_HIGH"]));
    expect(three?.kind).toBe("considerShortening");
    expect(three?.reasons).toHaveLength(3);
  });

  it("does not mutate the readiness reasons", () => {
    const r = ok(["RHR_HIGH", "HRV_LOW"]);
    const hint = longRunDayHint(long, r)!;
    hint.reasons.pop();
    expect(r.reasons).toHaveLength(2);
  });
});
