import { describe, expect, it } from "vitest";
import { addDays } from "./local-day";
import { readiness, readinessBreakdown, readinessRuleView, readinessView } from "./readiness";
import type { LoadStatus } from "./training-load";
import type { WellnessRow } from "./wellness";

const DAY = "2026-12-05";

/** 28 days of a steady baseline (RHR 50, HRV 80, 8 h sleep) before DAY. */
function baseline(): WellnessRow[] {
  return Array.from({ length: 28 }, (_, i) => ({
    day: addDays(DAY, -(i + 1)),
    resting_hr: 50,
    hrv_ms: 80,
    sleep_minutes: 480,
  }));
}

/** Same baseline, but HRV 50 on the 6 days before DAY: the 7-day mean is below the range (one low morning no longer counts, #2109). */
function lowHrvWeek(): WellnessRow[] {
  return baseline().map((r) => (r.day >= addDays(DAY, -6) ? { ...r, hrv_ms: 50 } : r));
}

const load = (over: Partial<LoadStatus>): LoadStatus => ({
  state: "balanced", fitness: 40, fatigue: 40, form: 0, formPct: 0, rampPct: 0, acuteChronic: 1, spike: false, ...over,
});

describe("readiness", () => {
  it("returns null without a row for the day", () => {
    expect(readiness(baseline(), DAY)).toBeNull();
    expect(readiness([], DAY)).toBeNull();
  });

  it("good sleep and baseline HR -> normal, no reasons, ok confidence", () => {
    const rows = [...baseline(), { day: DAY, resting_hr: 50, hrv_ms: 80, sleep_minutes: 470 }];
    expect(readiness(rows, DAY, load({}))).toEqual({ verdict: "normal", reasons: [], confidence: "ok" });
  });

  it("one flag stays normal but is listed", () => {
    const rows = [...baseline(), { day: DAY, resting_hr: 60, hrv_ms: 80, sleep_minutes: 470 }];
    expect(readiness(rows, DAY)).toMatchObject({ verdict: "normal", reasons: ["RHR_HIGH"] });
  });

  it("two flags -> easy", () => {
    const rows = [...lowHrvWeek(), { day: DAY, resting_hr: 60, hrv_ms: 50, sleep_minutes: 470 }];
    expect(readiness(rows, DAY)).toMatchObject({ verdict: "easy", reasons: ["RHR_HIGH", "HRV_LOW"] });
  });

  it("three flags -> rest", () => {
    const rows = [...lowHrvWeek(), { day: DAY, resting_hr: 60, hrv_ms: 50, sleep_minutes: 470, readiness: 3 }];
    const r = readiness(rows, DAY);
    expect(r?.verdict).toBe("rest");
    expect(r?.reasons).toEqual(["RHR_HIGH", "HRV_LOW", "READINESS_LOW"]);
  });

  it("illness note alone -> rest", () => {
    const rows = [...baseline(), { day: DAY, resting_hr: 50, hrv_ms: 80, sleep_minutes: 470 }];
    expect(readiness(rows, DAY, null, { illness: true })).toMatchObject({ verdict: "rest", reasons: ["ILLNESS"] });
  });

  it("load signals add up with recovery flags", () => {
    const rows = [...baseline(), { day: DAY, resting_hr: 60, hrv_ms: 80, sleep_minutes: 470 }];
    const r = readiness(rows, DAY, load({ spike: true }));
    expect(r).toMatchObject({ verdict: "easy", reasons: ["RHR_HIGH", "LOAD_SPIKE"] });
    expect(readiness(rows, DAY, load({ spike: true, state: "overreaching" }))?.verdict).toBe("rest");
  });

  it("a load signal alone never gives rest; noData load is ignored", () => {
    const rows = [...baseline(), { day: DAY, resting_hr: 50, hrv_ms: 80, sleep_minutes: 470 }];
    expect(readiness(rows, DAY, load({ spike: true }))?.verdict).toBe("normal");
    expect(readiness(rows, DAY, load({ state: "noData", spike: true }))?.reasons).toEqual([]);
  });

  it("low confidence on a thin baseline or a single measured value", () => {
    expect(readiness([{ day: DAY, resting_hr: 50, hrv_ms: 80 }], DAY)?.confidence).toBe("low");
    const rows = [...baseline(), { day: DAY, resting_hr: 50 }];
    expect(readiness(rows, DAY)?.confidence).toBe("low");
  });
});

describe("readinessView", () => {
  it("is none without a wellness row for the day", () => {
    expect(readinessView([], "2026-12-06")).toEqual({ kind: "none" });
    expect(readinessView([{ day: "2026-12-05", resting_hr: 50 }], "2026-12-06")).toEqual({ kind: "none" });
  });

  it("returns a verdict, confidence and at most three reasons", () => {
    const view = readinessView([{ day: "2026-12-06", resting_hr: 50, hrv_ms: 60 }], "2026-12-06");
    expect(view.kind).toBe("ready");
    if (view.kind === "ready") {
      expect(["easy", "normal", "rest"]).toContain(view.verdict);
      expect(view.reasons.length).toBeLessThanOrEqual(3);
    }
  });
});

describe("readinessView with training load", () => {
  const rows = [...baseline(), { day: DAY, resting_hr: 58, hrv_ms: 80, sleep_minutes: 480 }];

  it("a load spike plus one recovery flag gives an easy day, never rest", () => {
    const view = readinessView(rows, DAY, load({ spike: true, acuteChronic: 1.8 }));
    expect(view).toMatchObject({ kind: "ready", verdict: "easy" });
    if (view.kind === "ready") expect(view.reasons.map((r) => r.code)).toContain("LOAD_SPIKE");
  });

  it("is unchanged without load data", () => {
    expect(readinessView(rows, DAY)).toEqual(readinessView(rows, DAY, null));
    expect(readinessView(rows, DAY, load({ state: "noData" }))).toEqual(readinessView(rows, DAY));
  });
});

describe("readinessBreakdown", () => {
  it("is null without a row for the day", () => {
    expect(readinessBreakdown(baseline(), DAY)).toBeNull();
  });

  it("lists every signal, today vs own baseline", () => {
    const rows = [...baseline(), { day: DAY, resting_hr: 60, hrv_ms: 80, sleep_minutes: 450 }];
    expect(readinessBreakdown(rows, DAY, load({ state: "balanced" }))).toEqual([
      { key: "rhr", state: "flagged", value: 60, baseline: 50 },
      // 22 days of range history: the HRV row shows the 7-day mean vs the 60-day usual (#2109)
      { key: "hrv", state: "ok", value: 80, baseline: 80, basis: "avg7" },
      { key: "sleep", state: "ok", value: 7.5 },
      { key: "load", state: "ok" },
    ]);
  });

  it("missing signals are noData, not hidden", () => {
    const rows = [{ day: DAY, resting_hr: 50 }];
    expect(readinessBreakdown(rows, DAY)?.map((s) => [s.key, s.state])).toEqual([
      ["rhr", "ok"], ["hrv", "noData"], ["sleep", "noData"], ["load", "noData"],
    ]);
  });

  it("a single flagged signal never produces rest", () => {
    const rows = [...baseline(), { day: DAY, resting_hr: 65, hrv_ms: 80, sleep_minutes: 470 }];
    expect(readinessBreakdown(rows, DAY)?.filter((s) => s.state === "flagged")).toHaveLength(1);
    expect(readiness(rows, DAY)?.verdict).not.toBe("rest");
  });
});

describe("readinessRuleView", () => {
  it("is null without a row for the day", () => {
    expect(readinessRuleView(baseline(), DAY)).toBeNull();
  });

  it("counts signals against the easy and rest thresholds", () => {
    const rows = [...lowHrvWeek(), { day: DAY, resting_hr: 60, hrv_ms: 50, sleep_minutes: 470 }];
    expect(readinessRuleView(rows, DAY)).toEqual({ verdict: "easy", signals: 2, illness: false, easyAt: 2, restAt: 3 });
  });

  it("no signals -> normal with zero counted", () => {
    const rows = [...baseline(), { day: DAY, resting_hr: 50, hrv_ms: 80, sleep_minutes: 470 }];
    expect(readinessRuleView(rows, DAY)).toMatchObject({ verdict: "normal", signals: 0, illness: false });
  });

  it("illness note is flagged separately and does not count as a signal", () => {
    const rows = [...baseline(), { day: DAY, resting_hr: 50, hrv_ms: 80, sleep_minutes: 470 }];
    expect(readinessRuleView(rows, DAY, null, { illness: true })).toMatchObject({ verdict: "rest", signals: 0, illness: true });
  });
});
