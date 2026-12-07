import { describe, expect, it } from "vitest";
import type { TrendDay } from "@wydolni/core/trends";
import type { LoadStatus } from "@wydolni/core/training-load";
import { readinessSignals, readinessView, usualSignals } from "./readiness-model";

const TODAY = "2026-12-06";
const dayOffset = (n: number) => new Date(Date.UTC(2026, 11, 6 - n)).toISOString().slice(0, 10);

/** 14 baseline days: rhr 50, hrv 80, sleep 8 h. */
const baseline: TrendDay[] = Array.from({ length: 14 }, (_, i) => ({ day: dayOffset(i + 1), rhr: 50, hrv: 80, sleepHours: 8 }));

describe("readinessView", () => {
  it("is none without an entry for today", () => {
    expect(readinessView(baseline, TODAY)).toEqual({ kind: "none" });
  });

  it("is normal with no reasons when today matches the baseline", () => {
    const view = readinessView([...baseline, { day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 }], TODAY);
    expect(view).toMatchObject({ kind: "ready", verdict: "normal", confidence: "ok", reasons: [] });
  });

  it("never says rest from a single weak signal", () => {
    const view = readinessView([...baseline, { day: TODAY, rhr: 70, hrv: 80, sleepHours: 8 }], TODAY);
    expect(view).toMatchObject({ kind: "ready", verdict: "normal" });
  });

  it("suggests an easy day with two signals and reports their numbers", () => {
    const view = readinessView([...baseline, { day: TODAY, rhr: 70, hrv: 40, sleepHours: 8 }], TODAY);
    if (view.kind !== "ready") throw new Error("expected ready");
    expect(view.verdict).toBe("easy");
    expect(view.reasons).toEqual(
      expect.arrayContaining([
        { code: "RHR_HIGH", values: { value: 70, baseline: 50 } },
        { code: "HRV_LOW", values: { value: 40, baseline: 80 } },
      ]),
    );
  });

  it("has low confidence without a personal baseline", () => {
    const view = readinessView([{ day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 }], TODAY);
    expect(view).toMatchObject({ kind: "ready", confidence: "low" });
  });
});

describe("readinessSignals", () => {
  it("is empty without an entry for today", () => {
    expect(readinessSignals(baseline, TODAY)).toEqual([]);
  });

  it("lists all four signals, missing ones as noData", () => {
    const rows = readinessSignals([...baseline, { day: TODAY, rhr: 70, hrv: null, sleepHours: 8 }], TODAY);
    expect(rows.map((r) => [r.key, r.state])).toEqual([["rhr", "flagged"], ["hrv", "noData"], ["sleep", "ok"], ["load", "noData"]]);
  });
});

describe("readinessSignals with training load", () => {
  const today: TrendDay = { day: TODAY, rhr: 50, hrv: 80, sleepHours: 8 };
  const load = (over: Partial<LoadStatus>): LoadStatus => ({
    state: "balanced", fitness: 40, fatigue: 40, form: 0, formPct: 0, rampPct: 0, acuteChronic: 1, spike: false, ...over,
  });

  it("marks the load row flagged on a spike and ok otherwise", () => {
    const rows = (l: LoadStatus) => readinessSignals([...baseline, today], TODAY, l).find((r) => r.key === "load")?.state;
    expect(rows(load({ spike: true, acuteChronic: 1.9 }))).toBe("flagged");
    expect(rows(load({}))).toBe("ok");
  });

  it("keeps the load row noData without load", () => {
    expect(readinessSignals([...baseline, today], TODAY).find((r) => r.key === "load")?.state).toBe("noData");
  });
});

describe("usualSignals", () => {
  it("maps TrendDay rows to today vs the 28-day median and hides signals not logged today", () => {
    const r = usualSignals([...baseline, { day: TODAY, rhr: 53, sleepHours: 7 }], TODAY);
    expect(r.map((s) => s.key)).toEqual(["rhr", "sleep"]);
    expect(r[0]).toMatchObject({ state: "ok", usual: 50, diff: 3, direction: "above" });
    expect(r[1]).toMatchObject({ usual: 8, diff: 1, direction: "below" });
  });

  it("is empty without an entry for today", () => {
    expect(usualSignals(baseline, TODAY)).toEqual([]);
  });
});
