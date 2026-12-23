import { describe, expect, it } from "vitest";
import { addDays } from "./local-day";
import { readinessHistory, readinessView, trendDaysToWellnessRows } from "./readiness";
import { runLoadStatus } from "./training-load";
import type { WellnessRow } from "./wellness";

const TODAY = "2026-12-05";

/** 28 days of a steady baseline (RHR 50, HRV 80, 8 h sleep) before and including TODAY-1. */
function baseline(): WellnessRow[] {
  return Array.from({ length: 28 }, (_, i) => ({ day: addDays(TODAY, -(i + 1)), resting_hr: 50, hrv_ms: 80, sleep_minutes: 480 }));
}

describe("readinessHistory", () => {
  it("returns one entry per day, oldest first, ending with today", () => {
    const h = readinessHistory(baseline(), TODAY, 14);
    expect(h).toHaveLength(14);
    expect(h[0]!.day).toBe(addDays(TODAY, -13));
    expect(h.at(-1)!.day).toBe(TODAY);
  });

  it("a day without a wellness entry has no verdict", () => {
    const h = readinessHistory(baseline(), TODAY, 3);
    expect(h.at(-1)!.view).toEqual({ kind: "none" }); // no row for TODAY
    expect(h[0]!.view.kind).toBe("ready");
  });

  it("does not use data after the day", () => {
    const base = baseline();
    const withFuture = [...base, { day: TODAY, resting_hr: 75, hrv_ms: 20, sleep_minutes: 180 }];
    const before = readinessHistory(base, addDays(TODAY, -1), 5);
    const after = readinessHistory(withFuture, TODAY, 6).slice(0, 5);
    expect(after).toEqual(before);
  });

  it("a later training load does not change an earlier verdict", () => {
    const day = addDays(TODAY, -2);
    const loadDays = Array.from({ length: 10 }, (_, i) => ({ date: addDays(TODAY, -i), durationS: 7200 }));
    const withLoad = readinessHistory(baseline(), TODAY, 3, loadDays);
    const without = readinessHistory(baseline(), TODAY, 3, loadDays.filter((l) => l.date <= day));
    expect(withLoad[0]!).toEqual(without[0]!);
  });

  it("today matches the Today card for the same inputs", () => {
    const rows = [...baseline(), { day: TODAY, resting_hr: 60, hrv_ms: 60, sleep_minutes: 300 }];
    const loadDays = [{ date: addDays(TODAY, -1), durationS: 3600 }];
    const h = readinessHistory(rows, TODAY, 14, loadDays);
    expect(h.at(-1)!.view).toEqual(readinessView(rows, TODAY, runLoadStatus(loadDays, TODAY)));
  });

  it("flags a bad day as easier or rest than a normal day", () => {
    const low = baseline().map((r) => (r.day >= addDays(TODAY, -6) ? { ...r, hrv_ms: 50 } : r));
    const rows = [...low, { day: TODAY, resting_hr: 60, hrv_ms: 50, sleep_minutes: 470 }];
    const last = readinessHistory(rows, TODAY, 2).at(-1)!.view;
    expect(last.kind === "ready" && last.verdict === "easy").toBe(true);
  });

  it("counts extra load (strength sessions) like the Today card", () => {
    const rows = [...baseline(), { day: TODAY, resting_hr: 60, hrv_ms: 60, sleep_minutes: 300 }];
    const extra = Array.from({ length: 6 }, (_, i) => ({ date: addDays(TODAY, -i), durationS: 5400, rpe: 8, sport: "strength" }));
    const h = readinessHistory(rows, TODAY, 14, [], extra);
    expect(h.at(-1)!.view).toEqual(readinessView(rows, TODAY, runLoadStatus([], TODAY, extra)));
  });

  it("maps trend days to wellness rows (sleep hours to minutes, missing to null)", () => {
    const [r] = trendDaysToWellnessRows([{ day: TODAY, sleepHours: 7.5 } as never]);
    expect(r).toMatchObject({ day: TODAY, sleep_minutes: 450, resting_hr: null, hrv_ms: null });
  });

  it("zero or negative days gives an empty list", () => {
    expect(readinessHistory(baseline(), TODAY, 0)).toEqual([]);
    expect(readinessHistory(baseline(), TODAY, -3)).toEqual([]);
  });
});
