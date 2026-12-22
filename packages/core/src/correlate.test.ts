import { describe, expect, it } from "vitest";
import { addDays } from "./local-day";
import { correlate, intakeVsWeightChange, sleepVsNextDayPace, type CorrelationPair } from "./correlate";

const start = "2026-10-01";
const pairs = (xs: number[], ys: number[]): CorrelationPair[] => xs.map((x, i) => ({ day: addDays(start, i), x, y: ys[i]! }));
const seq = (n: number) => Array.from({ length: n }, (_, i) => i);

describe("correlate", () => {
  it("detects a monotonic (even non-linear) relationship as strong", () => {
    const x = seq(30);
    const r = correlate(pairs(x, x.map((v) => v ** 3)));
    expect(r).toMatchObject({ status: "strong", r: 1, n: 30, direction: "positive", reason: null });
    const neg = correlate(pairs(x, x.map((v) => -v)));
    expect(neg).toMatchObject({ status: "strong", r: -1, direction: "negative" });
  });
  it("rates noise as weak", () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const x = seq(60).map(() => rnd());
    const y = seq(60).map(() => rnd());
    const r = correlate(pairs(x, y));
    expect(r.status).toBe("weak");
    expect(Math.abs(r.r!)).toBeLessThan(0.3);
  });
  it("handles ties with average ranks", () => {
    const x = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11];
    const r = correlate(pairs(x, x));
    expect(r.r).toBe(1);
  });
  it("is insufficient below the minimum pairs", () => {
    const r = correlate(pairs(seq(20), seq(20)));
    expect(r).toMatchObject({ status: "insufficient", r: null, n: 20, reason: "too-few-pairs" });
    expect(correlate(pairs(seq(10), seq(10)), { minPairs: 10 }).status).toBe("strong");
  });
  it("does not divide by zero on a constant series", () => {
    const r = correlate(pairs(seq(30), seq(30).map(() => 5)));
    expect(r).toMatchObject({ status: "insufficient", r: null, reason: "constant-series" });
  });
  it("flags spans under six weeks and ignores non-finite values", () => {
    expect(correlate(pairs(seq(25), seq(25))).shortSpan).toBe(true);
    const long = pairs(seq(25), seq(25)).map((p, i) => ({ ...p, day: addDays(start, i * 2) }));
    expect(correlate(long).shortSpan).toBe(false);
    const withNaN = [...pairs(seq(25), seq(25)), { day: "2026-12-01", x: Number.NaN, y: 1 }];
    expect(correlate(withNaN).n).toBe(25);
  });
  it("has no causal field in the result", () => {
    expect(Object.keys(correlate([]))).toEqual(["n", "spanDays", "shortSpan", "status", "r", "direction", "reason"]);
  });
});

describe("pair builders", () => {
  it("pairs the night logged on day D (wake-up day) with the runs of day D and averages same-day runs (#2161)", () => {
    const wellness = [
      { day: "2026-12-02", sleep_minutes: 450 },
      { day: "2026-12-03", sleep_minutes: 360 },
      { day: "2026-12-04", sleep_minutes: null },
      { day: "2026-12-05", sleep_minutes: 480 },
    ];
    const runs = [
      { day: "2026-12-02", paceSecPerKm: 330 },
      { day: "2026-12-03", paceSecPerKm: 340 },
      { day: "2026-12-03", paceSecPerKm: 360 },
      { day: "2026-12-04", paceSecPerKm: 300 },
      { day: "2026-12-05", paceSecPerKm: 0 },
      { day: "2026-12-06", paceSecPerKm: 320 },
    ];
    expect(sleepVsNextDayPace(wellness, runs)).toEqual([
      { day: "2026-12-02", x: 7.5, y: 330 },
      { day: "2026-12-03", x: 6, y: 350 },
    ]);
  });
  it("pairs 7-day average kcal with the weight change over the next 14 days", () => {
    const kcal = new Map<string, number>();
    for (let i = 0; i < 7; i++) kcal.set(addDays("2026-11-01", i), 2000 + (i === 0 ? 700 : 0));
    const wellness = [
      { day: "2026-10-31", weight_kg: 90 },
      { day: "2026-11-08", weight_kg: 80 },
      { day: "2026-11-20", weight_kg: 79 },
    ];
    const out = intakeVsWeightChange(kcal, wellness);
    // 11-05 has only one weight in its 14-day window; 11-06 and 11-07 qualify; weights before the pair day are excluded
    expect(out).toEqual([
      { day: "2026-11-06", x: 2117, y: -1 },
      { day: "2026-11-07", x: 2100, y: -1 },
    ]);
  });
  it("skips days with fewer than 5 logged days or fewer than 2 later weights", () => {
    const kcal = new Map([["2026-11-01", 2000], ["2026-11-02", 2000]]);
    expect(intakeVsWeightChange(kcal, [{ day: "2026-11-03", weight_kg: 80 }, { day: "2026-11-10", weight_kg: 79 }])).toEqual([]);
  });
});
