import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { formatDecimal } from "./calculators";
import { readiness } from "./readiness";
import { round1 } from "./round";
import { sleepBalance } from "./sleep-balance";
import { runLoadStatus } from "./training-load";
import { longRunDominance, trendsObservations, weekObservations } from "./week-observations";

// #2209: thin data must not give a confident verdict; numbers in text must read like the rest of the app.
const T = "2026-12-16";

describe("load spike needs 28 days of history", () => {
  it("a brand-new user with one run has no acute:chronic and no spike", () => {
    const s = runLoadStatus([{ date: T, durationS: 3600 }], T);
    expect(s.acuteChronic).toBeNull();
    expect(s.spike).toBe(false);
  });
  it("a first week of 3 runs gives no LOAD_SPIKE observation", () => {
    const runs = [0, 2, 4].map((i) => ({ date: addDays(T, -i), distanceKm: 5, durationS: 1800 }));
    expect(trendsObservations({ days: [], runs, today: T }).map((o) => o.rule)).not.toContain("LOAD_SPIKE");
  });
  it("readiness adds no LOAD_SPIKE reason for a first-ever run", () => {
    const r = readiness([{ day: T, resting_hr: 50 }], T, runLoadStatus([{ date: T, durationS: 3600 }], T));
    expect(r?.reasons ?? []).not.toContain("LOAD_SPIKE");
  });
  it("with 6 weeks of steady running and a doubled last week, the spike is still reported", () => {
    const runs = Array.from({ length: 42 }, (_, i) => ({ date: addDays(T, -i), durationS: i < 7 ? 7200 : 2400 }));
    expect(runLoadStatus(runs, T).spike).toBe(true);
  });
});

describe("observation numbers are Polish text", () => {
  it("km and hours use a decimal comma", () => {
    const [v] = weekObservations({ loggedDays: 5, volume: { km: 12.5, prevKm: 9.2 } });
    expect(v?.params).toMatchObject({ km: "12,5", prevKm: "9,2" });
    const [s] = weekObservations({ loggedDays: 5, sleepShort: { avgHours: 6.4, usualHours: 7.5, diffMin: 66 } });
    expect(s?.params).toMatchObject({ avgHours: "6,4", usualHours: "7,5", diffMin: 66 });
  });
  it("a fast loss reads 'spadła o 1,2 kg', not 'o -1.2 kg'", () => {
    const [w] = weekObservations({ loggedDays: 5, weight: { points: [], average: 70, changeKg: -1.2, lossTooFast: true } });
    expect(w?.rule).toBe("WEIGHT_LOSS_FAST");
    expect(w?.params.changeKg).toBe("1,2");
  });
});

describe("long-run share stays inside 51–99 %", () => {
  it("just above half never shows 50 %, a near-total share never shows 100 %", () => {
    expect(longRunDominance([10.02, 5, 5], true)?.sharePct).toBe(51);
    expect(longRunDominance([30, 0.1, 0.05], true)?.sharePct).toBe(99);
    expect(longRunDominance([10, 5, 4], true)?.sharePct).toBe(53);
  });
});

describe("rounding agrees between formatDecimal, round1 and the sleep balance", () => {
  it("formatDecimal rounds like round1 for positives", () => {
    for (const v of [0.95, 1.45, 2.05, 12.35, 0.05]) expect(formatDecimal(v)).toBe(round1(v).toFixed(1).replace(".", ","));
  });
  it("the sleep balance matches the per-night gaps shown next to it", () => {
    const week = Array.from({ length: 7 }, (_, i) => ({ day: addDays(T, -i), sleepHours: 7.0 }));
    const base = Array.from({ length: 20 }, (_, i) => ({ day: addDays(T, -8 - i), sleepHours: 7.04 }));
    const b = sleepBalance([...week, ...base], T)!;
    expect(b.targetHours).toBe(7);
    expect(b.perNight.every((n) => n.diffHours === 0)).toBe(true);
    expect(b.balanceHours).toBe(0);
  });
});
