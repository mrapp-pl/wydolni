import { describe, expect, it } from "vitest";
import { longRunDayHint } from "./long-run-day-hint";
import type { Readiness, ReadinessVerdict } from "./readiness";

const long = { kind: "run", unit: "D1" } as const;
const easyRun = { kind: "run", unit: "E4" } as const;
const ready = (verdict: ReadinessVerdict, reasons: Readiness["reasons"] = []): Readiness => ({ verdict, reasons, confidence: "ok" });

describe("longRunDayHint (#1894)", () => {
  it("is null when today is not a long-run day", () => {
    for (const verdict of ["rest", "easy", "normal"] as const) {
      const r = ready(verdict, ["RHR_HIGH", "HRV_LOW"]);
      expect(longRunDayHint(easyRun, r)).toBeNull();
      expect(longRunDayHint({ kind: "race", unit: null }, r)).toBeNull();
      expect(longRunDayHint({ kind: "run", unit: null }, r)).toBeNull();
      expect(longRunDayHint(null, r)).toBeNull();
      expect(longRunDayHint(undefined, r)).toBeNull();
    }
  });

  it("is null without a verdict or with low confidence, whatever the verdict", () => {
    expect(longRunDayHint(long, null)).toBeNull();
    for (const verdict of ["rest", "easy", "normal"] as const) {
      expect(longRunDayHint(long, { verdict, reasons: ["RHR_HIGH", "HRV_LOW", "SLEEP_SHORT"], confidence: "low" })).toBeNull();
    }
  });

  it("rest: suggests moving the run, never a shorter one, and does not repeat the reasons", () => {
    expect(longRunDayHint(long, ready("rest", ["RHR_HIGH", "HRV_LOW", "SLEEP_SHORT"]))).toEqual({ kind: "considerMoving", reasons: [] });
  });

  it("easy: suggests a shorter or slower run with the reasons", () => {
    expect(longRunDayHint(long, ready("easy", ["RHR_HIGH", "SLEEP_SHORT"]))).toEqual({ kind: "considerShortening", reasons: ["RHR_HIGH", "SLEEP_SHORT"] });
  });

  it("normal: adds nothing", () => {
    expect(longRunDayHint(long, ready("normal"))).toBeNull();
    expect(longRunDayHint(long, ready("normal", ["SLEEP_SHORT"]))).toBeNull();
  });

  it("follows the verdict, not the number of reasons", () => {
    // A recorded illness means rest with one or two reasons.
    expect(longRunDayHint(long, ready("rest", ["ILLNESS"]))?.kind).toBe("considerMoving");
    expect(longRunDayHint(long, ready("rest", ["RHR_HIGH", "ILLNESS"]))?.kind).toBe("considerMoving");
    expect(longRunDayHint(long, ready("normal", ["RHR_HIGH", "HRV_LOW"]))).toBeNull();
  });

  it("does not mutate the readiness reasons", () => {
    const r = ready("easy", ["RHR_HIGH", "HRV_LOW"]);
    longRunDayHint(long, r)!.reasons.pop();
    expect(r.reasons).toHaveLength(2);
  });
});
