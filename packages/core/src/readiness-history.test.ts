import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { readiness, readinessHistory } from "./readiness";
import { runLoadStatus } from "./training-load";
import type { WellnessRow } from "./wellness";

const TODAY = "2026-12-16";
/** 40 steady days (RHR 50, HRV 80, 8 h) ending yesterday, then `recent` overrides by days back. */
function rows(over: Record<number, Partial<WellnessRow>> = {}): WellnessRow[] {
  return Array.from({ length: 40 }, (_, i) => ({ day: addDays(TODAY, -i), resting_hr: 50, hrv_ms: 80, sleep_minutes: 480, ...(over[i] ?? {}) }));
}
const runs = Array.from({ length: 30 }, (_, i) => ({ date: addDays(TODAY, -i), durationS: 2400 }));

describe("readinessHistory", () => {
  it("one entry per day, oldest first; today matches the Today card", () => {
    const r = rows({ 0: { resting_hr: 60, hrv_ms: 50 } });
    const h = readinessHistory(r, runs, TODAY);
    expect(h).toHaveLength(14);
    expect(h[0]?.day).toBe(addDays(TODAY, -13));
    expect(h[13]?.day).toBe(TODAY);
    expect(h[13]?.verdict).toBe(readiness(r, TODAY, runLoadStatus(runs, TODAY))?.verdict);
    expect(h[13]?.reasons).toEqual(expect.arrayContaining(["RHR_HIGH", "HRV_LOW"]));
    expect(h[12]?.reasons).not.toContain("RHR_HIGH");
  });

  it("a day without a wellness entry has no verdict", () => {
    const r = rows().filter((x) => x.day !== addDays(TODAY, -3));
    expect(readinessHistory(r, runs, TODAY)[10]).toEqual({ day: addDays(TODAY, -3), verdict: null, reasons: [] });
  });

  it("later data never changes an earlier day", () => {
    const base = readinessHistory(rows(), runs, TODAY);
    const withLaterSpike = readinessHistory(rows({ 0: { resting_hr: 70, hrv_ms: 40, readiness: 2 } }), [...runs, { date: TODAY, durationS: 20000 }], TODAY);
    expect(withLaterSpike.slice(0, 13)).toEqual(base.slice(0, 13));
    expect(withLaterSpike[13]?.verdict).not.toBe(base[13]?.verdict);
  });
});
