import { describe, expect, it } from "vitest";
import { addDays } from "./local-day";
import { EXTRA_LOAD_DAYS, readinessHistory, readinessView, trendDaysToWellnessRows } from "./readiness";
import { runLoadStatus } from "./training-load";
import type { TrendDay } from "./trends";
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

  it("a day with only a weight, steps or a meal has no verdict", () => {
    const at = (n: number) => addDays(TODAY, -n);
    const trend: TrendDay[] = [
      ...Array.from({ length: 28 }, (_, i) => ({ day: at(i + 3), rhr: 50, hrv: 80, sleepHours: 8 })),
      { day: at(2), weightKg: 66 },
      { day: at(1), intakeKcal: 2100, steps: 7000 },
      { day: TODAY, sleepHours: 8 },
    ];
    const h = readinessHistory(trendDaysToWellnessRows(trend), TODAY, 4);
    expect(h.map((d) => d.view.kind)).toEqual(["ready", "none", "none", "ready"]);
  });

  it("weeks of strength sessions give today the verdict of the Today card, which reads the last 28 days", () => {
    const rows = [...baseline(), { day: TODAY, resting_hr: 62, hrv_ms: 80, sleep_minutes: 480 }];
    const verdicts = new Set<string>();
    for (const quietDays of [7, 10, 14, 21]) {
      for (const minutes of [45, 75, 120]) {
        // 42 days as the screen loads them: light sessions, then a heavy last stretch
        const all = Array.from({ length: 42 }, (_, i) => ({ date: addDays(TODAY, -i), durationS: (i < quietDays ? minutes : 20) * 60, rpe: i < quietDays ? 9 : 3, sport: "strength" }))
          .filter((_, i) => i !== 27); // no session on the first day of the card's window: its history is one day short
        const card = readinessView(rows, TODAY, runLoadStatus([], TODAY, all.filter((a) => a.date > addDays(TODAY, -EXTRA_LOAD_DAYS))));
        expect(readinessHistory(rows, TODAY, 14, [], all).at(-1)!.view).toEqual(card);
        const unbounded = readinessView(rows, TODAY, runLoadStatus([], TODAY, all));
        if (card.kind === "ready" && unbounded.kind === "ready") verdicts.add(`${card.verdict}/${unbounded.verdict}`);
      }
    }
    expect([...verdicts].some((v) => new Set(v.split("/")).size > 1)).toBe(true); // the cases do tell the two windows apart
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
