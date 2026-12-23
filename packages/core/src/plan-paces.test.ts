import { describe, expect, it } from "vitest";
import { fitnessIndex, trainingPaces } from "./paces";
import { LEVEL_DISTANCE_KM, LEVEL_TABLE } from "./plan-levels";
import { dropPlanPaces, formatPlanPaces, indexFromThreshold, parsePlanPaces, planPaces, planPacesText, sixtyMinutePace } from "./plan-paces";
import { parseWorkKm } from "./plan-week";
import { formatPace } from "./time";

const at = (km: number, seconds: number) => planPaces({ index: fitnessIndex(km, seconds)! });

describe("planPaces", () => {
  it.each([
    { km: LEVEL_DISTANCE_KM.hm, seconds: 7200, threshold: "5:27", easy: ["6:48", "7:43"] },
    { km: LEVEL_DISTANCE_KM.hm, seconds: 5400, threshold: "4:09", easy: ["5:13", "5:56"] },
    { km: LEVEL_DISTANCE_KM.hm, seconds: 4500, threshold: "3:30", easy: ["4:24", "5:01"] },
    { km: 10, seconds: 3300, threshold: "5:32", easy: ["6:54", "7:49"] },
    { km: 5, seconds: 1200, threshold: "4:14", easy: ["5:19", "6:03"] },
  ])("$km km in $seconds s", ({ km, seconds, threshold, easy }) => {
    const p = at(km, seconds);
    expect(formatPace(p.Q.fast)).toBe(threshold);
    expect([formatPace(p.E.fast), formatPace(p.E.slow)]).toEqual(easy);
  });

  it("ordered at every level: short repetitions, 5 km, 10 km, half marathon, easy; threshold faster than easy", () => {
    for (const kind of ["5k", "10k", "hm"] as const) {
      for (const row of LEVEL_TABLE[kind]) {
        const p = at(LEVEL_DISTANCE_KM[kind], row.seconds);
        const order = [p.R.fast, p.R.slow, p.T5K.fast, p.T10K.fast, p.THM.fast, p.E.fast, p.E.slow];
        expect(order).toEqual([...order].sort((a, b) => a - b));
        expect(p.Q.fast).toBeGreaterThan(p.T5K.fast);
        expect(p.Q.slow).toBeLessThan(p.E.fast);
      }
    }
  });

  it("threshold is the pace for about 60 minutes: a one-hour 10 km runner gets the race pace, not a slower one", () => {
    const p = at(10, 3600);
    expect(p.Q.fast).toBeCloseTo(360, 5);
    // the multipliers used for older plan days: 18–29 s/km slower
    expect(trainingPaces(360).Q.fast - p.Q.fast).toBeGreaterThan(15);
    expect(trainingPaces(360).E.slow - p.E.slow).toBeGreaterThan(15);
  });

  it("a measured threshold wins, and a very different one moves the other paces too", () => {
    const index = fitnessIndex(10, 2700)!;
    expect(planPaces({ index, labThresholdPace: 268 }).Q).toEqual({ fast: 268, slow: 273 });
    expect(planPaces({ index, labThresholdPace: 268 }).E).toEqual(planPaces({ index }).E);
    const fast = planPaces({ index, labThresholdPace: 220 });
    expect(fast.T5K.fast).toBeLessThan(220);
    expect(fast.E.fast).toBeGreaterThan(225);
    const slow = planPaces({ index, labThresholdPace: 360 });
    expect(slow.Q.slow).toBeLessThan(slow.E.fast);
    expect(indexFromThreshold(sixtyMinutePace(50))).toBeCloseTo(50, 6);
  });
});

describe("paces kept with a plan day", () => {
  it("round trip: km of work for the rules, paces for the card", () => {
    const text = formatPlanPaces({ THM: 9 }, { THM: { fast: 255.6, slow: 255.6 }, L: { fast: 313, slow: 356 } });
    expect(text).toBe("THM 9 km @4:16 · L @5:13–5:56");
    expect(parseWorkKm(text)).toEqual({ THM: 9 });
    expect(parsePlanPaces(text)).toEqual({ THM: { fast: 256, slow: 256 }, L: { fast: 313, slow: 356 } });
    expect(planPacesText(text)).toBe("THM 4:16 · L 5:13–5:56");
  });

  it("km with a decimal comma and a pace rounded up to a full minute", () => {
    const text = formatPlanPaces({ R: 0.6 }, { E: { fast: 299.7, slow: 341 } });
    expect(text).toBe("R 0,6 km · E @5:00–5:41");
    expect(parseWorkKm(text)).toEqual({ R: 0.6 });
  });

  it("without its paces the day keeps its km of work", () => {
    expect(dropPlanPaces("THM 9 km @4:16 · L @5:13–5:56")).toBe("THM 9 km");
    expect(dropPlanPaces("Q 8 km · R 0,6 km")).toBe("Q 8 km · R 0,6 km");
    expect(dropPlanPaces("E @5:00–5:41")).toBeNull();
    expect(dropPlanPaces(null)).toBeNull();
  });

  it("older days and days set by hand have no paces", () => {
    for (const text of [null, undefined, "", "Q 8 km · R 0,6 km", "Q 8 km @ szybko"]) {
      expect(parsePlanPaces(text)).toBeNull();
      expect(planPacesText(text)).toBeNull();
    }
  });
});
