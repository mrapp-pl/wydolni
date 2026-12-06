import { describe, expect, it } from "vitest";
import { SLEEP_CONSISTENCY, sleepConsistency } from "./sleep-consistency";

const TODAY = "2026-12-06";
const d = (day: string, sleepHours: number | null | undefined) => ({ day, sleepHours });

describe("sleepConsistency", () => {
  it("returns null below 4 logged nights in the window", () => {
    const days = [d("2026-12-06", 7), d("2026-12-05", 7), d("2026-12-04", 7)];
    expect(sleepConsistency(days, TODAY)).toBeNull();
    expect(sleepConsistency([], TODAY)).toBeNull();
  });

  it("ignores missing, non-finite and implausible values", () => {
    const days = [d("2026-12-06", 7), d("2026-12-05", null), d("2026-12-04", undefined), d("2026-12-03", Number.NaN), d("2026-12-02", 0), d("2026-12-01", 30), d("2026-11-30", 7)];
    expect(sleepConsistency(days, TODAY)).toBeNull();
  });

  it("computes average and spread over the 7-day window only", () => {
    const days = [d("2026-12-06", 8), d("2026-12-05", 7), d("2026-12-04", 6.5), d("2026-12-03", 7.5), d("2026-11-30", 3), d("2026-12-07", 12)];
    const r = sleepConsistency(days, TODAY);
    // 11-30 is the first day of the window (7 days ending 12-06), so it counts; 12-07 is in the future
    expect(r?.nights).toBe(5);
    expect(r?.averageHours).toBe(6.4);
    expect(r?.spreadMinutes).toBe(300);
  });

  it("excludes the first day outside the window and future days", () => {
    const days = [d("2026-12-06", 7), d("2026-12-05", 7), d("2026-12-04", 7), d("2026-12-03", 7), d("2026-11-29", 3), d("2026-12-07", 12)];
    const r = sleepConsistency(days, TODAY);
    expect(r?.nights).toBe(4);
    expect(r?.averageHours).toBe(7);
    expect(r?.spreadMinutes).toBe(0);
  });

  it("counts shorter nights against the user's own usual duration", () => {
    const window = [d("2026-12-06", 6), d("2026-12-05", 7.5), d("2026-12-04", 5.5), d("2026-12-03", 8)];
    const history = Array.from({ length: 10 }, (_, i) => d(`2026-11-${String(20 - i).padStart(2, "0")}`, 7.5));
    const r = sleepConsistency([...window, ...history], TODAY);
    expect(r?.usualHours).toBe(7.5);
    expect(r?.shorterNights).toBe(2);
  });

  it("gives no baseline comparison with thin history", () => {
    const window = [d("2026-12-06", 6), d("2026-12-05", 7), d("2026-12-04", 8), d("2026-12-03", 7)];
    const history = [d("2026-11-25", 7), d("2026-11-24", 7), d("2026-11-23", 7), d("2026-11-22", 7)];
    const r = sleepConsistency([...window, ...history], TODAY);
    expect(r?.usualHours).toBeNull();
    expect(r?.shorterNights).toBeNull();
  });

  it("ignores history older than the baseline span", () => {
    const window = [d("2026-12-06", 7), d("2026-12-05", 7), d("2026-12-04", 7), d("2026-12-03", 7)];
    const old = Array.from({ length: 8 }, (_, i) => d(`2026-10-${String(10 + i).padStart(2, "0")}`, 9));
    expect(sleepConsistency([...window, ...old], TODAY)?.usualHours).toBeNull();
  });

  it("works across a year boundary", () => {
    const r = sleepConsistency([d("2027-01-02", 7), d("2027-01-01", 7), d("2026-12-31", 8), d("2026-12-30", 6)], "2027-01-02");
    expect(r?.nights).toBe(4);
    expect(r?.spreadMinutes).toBe(120);
  });

  it("exposes the minimum as a constant", () => {
    expect(SLEEP_CONSISTENCY.minNights).toBe(4);
  });
});
