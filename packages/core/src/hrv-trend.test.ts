import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { readiness, readinessBreakdown, readinessView } from "./readiness";
import { HRV_TREND, hrvTrend } from "./signal-baseline";
import type { WellnessRow } from "./wellness";

const DAY = "2026-12-15";
/** HRV per day, index 0 = DAY, 1 = the day before, …; null = no value. */
function rows(values: readonly (number | null)[], extra: Partial<WellnessRow> = {}): WellnessRow[] {
  return values.map((v, i) => ({ day: addDays(DAY, -i), hrv_ms: v, resting_hr: 50, sleep_minutes: 480, ...(i === 0 ? extra : {}) }));
}
/** 60 baseline days alternating 70/90 (mean 80, SD 10; the 7 % floor gives the band 74–86), placed before the 7-day window. */
const history = Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? 70 : 90));

describe("hrvTrend", () => {
  it("is insufficient without enough baseline or window values", () => {
    expect(hrvTrend(rows([80, 80, 80, 80, 80, 80, 80, ...history.slice(0, 20)]), DAY)).toEqual({ state: "insufficient", daysBelow: 0 });
    expect(hrvTrend(rows([80, null, null, null, 80, 80, null, ...history]), DAY).state).toBe("insufficient");
    expect(hrvTrend([], DAY).state).toBe("insufficient");
  });

  it("one low morning inside an otherwise normal week stays within the band", () => {
    expect(hrvTrend(rows([55, 82, 80, 81, 79, 80, 82, ...history]), DAY)).toEqual({ state: "within", mean7: 77, low: 74, high: 86, daysBelow: 0 });
  });

  it("several low days push the 7-day mean below the band and count the streak", () => {
    // 7-day means: today 70, yesterday 72, two days ago 74 (all below ~74.2), three days ago 76
    const t = hrvTrend(rows([66, 66, 66, 66, 66, 80, 80, 80, 80, 80, ...history]), DAY);
    expect(t.state).toBe("below");
    expect(t.mean7).toBe(70);
    expect(t.daysBelow).toBe(3);
  });

  it("recovers to within once the week is back to normal, and can be above", () => {
    expect(hrvTrend(rows([80, 80, 80, 80, 80, 80, 80, 60, 60, 60, ...history]), DAY).state).toBe("within");
    expect(hrvTrend(rows([95, 95, 95, 95, 95, 95, 95, ...history]), DAY).state).toBe("above");
  });

  it("never narrower than the minimum band on a perfectly steady history", () => {
    const steady = Array.from({ length: 60 }, () => 80);
    const t = hrvTrend(rows([78, 78, 78, 78, 78, 78, 78, ...steady]), DAY);
    expect(t.state).toBe("within");
    expect(t.low).toBe(Math.round(80 * (1 - HRV_TREND.minBandPct)));
  });
});

describe("readiness with the HRV trend", () => {
  const lowWeekGoodMorning = rows([82, 62, 62, 64, 62, 64, 66, ...history]);

  it("a sustained dip counts as one signal even when this morning looks fine", () => {
    const r = readiness(lowWeekGoodMorning, DAY);
    expect(r?.reasons).toEqual(["HRV_TREND_LOW"]);
    expect(r?.verdict).toBe("normal");
  });

  it("never adds a second HRV signal when this morning is already flagged", () => {
    const r = readiness(rows([40, 62, 62, 64, 62, 64, 66, ...history]), DAY);
    expect(r?.reasons.filter((c) => c.startsWith("HRV"))).toEqual(["HRV_LOW"]);
  });

  it("the HRV trend alone never suggests rest", () => {
    expect(readiness(lowWeekGoodMorning, DAY)?.verdict).not.toBe("rest");
  });

  it("the view carries the 7-day mean, the band floor and the streak", () => {
    const view = readinessView(lowWeekGoodMorning, DAY);
    expect(view.kind === "ready" ? view.reasons : null).toEqual([{ code: "HRV_TREND_LOW", values: { value: 66, baseline: 74, days: 6 } }]);
  });

  it("the breakdown keeps today's fine morning unflagged and shows the low week as the trend", () => {
    const hrv = readinessBreakdown(lowWeekGoodMorning, DAY)?.find((s) => s.key === "hrv");
    expect(hrv).toMatchObject({ state: "ok", value: 82, trend: { state: "below", mean7: 66, low: 74, high: 86 } });
  });
});
