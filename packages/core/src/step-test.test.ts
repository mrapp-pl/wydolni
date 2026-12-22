import { describe, expect, it } from "vitest";
import { syntheticSamples, type SyntheticSegment } from "./activity-fixtures";
import { downsampleSamples } from "./activity-model";
import { compareStepTests, hrAtPace, lactateReading, paceAtHr, stepTestFromSamples, type StepTest } from "./step-test";

/** Made-up test: each step rises for 3 min, then holds its last-minute heart rate; standing rest after it. */
function recording(speeds: number[], hrs: number[], { restS = 60, restSpeed = 0, warmUp = true } = {}) {
  const steps = speeds.flatMap((speed, i): SyntheticSegment[] => [
    { durationS: 180, speed, hr: [hrs[i]! - 20, hrs[i]!] },
    { durationS: 60, speed, hr: [hrs[i]!, hrs[i]!] },
    { durationS: restS, speed: restSpeed, hr: [hrs[i]!, hrs[i]! - 25] },
  ]);
  const easy: SyntheticSegment[] = [{ durationS: 600, speed: 2.8, hr: [100, 125] }, { durationS: 90, speed: 0, hr: [125, 100] }];
  return syntheticSamples([...(warmUp ? easy : []), ...steps, ...(warmUp ? [{ durationS: 420, speed: 2.6, hr: [150, 130] } as SyntheticSegment] : [])], { withDistance: true });
}
const SPEEDS = [3, 3.2, 3.4, 3.6, 3.8, 4, 4.2, 4.4];
const HRS = [130, 137, 144, 151, 158, 165, 172, 179];

/** Steps given directly: speed m/s → pace, heart rate of the last minute. */
const test = (rows: [speed: number, hr: number | null][]): StepTest => ({
  steps: rows.map(([speed, hr], i) => ({ index: i + 1, durationS: 240, distanceM: speed * 240, paceSPerKm: 1000 / speed, hrLast60: hr, maxHr: hr, restS: 60 })),
});

describe("stepTestFromSamples", () => {
  it("reads 8 × 4 min with standing rests; warm-up and cool-down stay out", () => {
    const { steps } = stepTestFromSamples(recording(SPEEDS, HRS))!;
    expect(steps).toHaveLength(8);
    steps.forEach((s, i) => {
      expect(Math.abs(s.durationS - 240)).toBeLessThanOrEqual(8);
      expect(s.paceSPerKm).toBeCloseTo(1000 / SPEEDS[i]!, 1);
      expect(Math.abs(s.hrLast60! - HRS[i]!)).toBeLessThanOrEqual(1);
      expect(s.maxHr).toBe(HRS[i]);
    });
    expect(steps[7]!.restS).toBeNull();
  });

  it("works on the stored stream (one sample per 5 s) and with a paused watch in the rests", () => {
    const stored = stepTestFromSamples(downsampleSamples(recording(SPEEDS, HRS), 5))!.steps;
    expect(stored).toHaveLength(8);
    stored.forEach((s, i) => expect(Math.abs(s.paceSPerKm - 1000 / SPEEDS[i]!)).toBeLessThan(1));
    const paused = SPEEDS.flatMap((speed, i): SyntheticSegment[] => [
      { durationS: 240, speed, hr: [HRS[i]!, HRS[i]!] },
      { durationS: 60, speed: 0, paused: true },
    ]);
    expect(stepTestFromSamples(syntheticSamples(paused, { withDistance: true }))!.steps).toHaveLength(8);
  });

  it("reads jogged rests too", () => {
    expect(stepTestFromSamples(recording([3.6, 3.8, 4, 4.2, 4.4], [150, 156, 162, 168, 174], { restSpeed: 2, warmUp: false }))!.steps).toHaveLength(5);
  });

  it("without heart rate the steps stay, heart rate is null", () => {
    const noHr = recording(SPEEDS, HRS).map(({ hr: _hr, ...s }) => s);
    expect(stepTestFromSamples(noHr)!.steps.map((s) => s.hrLast60)).toEqual(Array(8).fill(null));
  });

  it("is not a step test: equal intervals, a steady run, three steps, long rests, no samples", () => {
    expect(stepTestFromSamples(recording([4, 4, 4, 4, 4, 4], [160, 162, 164, 166, 168, 170]))).toBeNull();
    expect(stepTestFromSamples(syntheticSamples([{ durationS: 3000, speed: 3.2, hr: [130, 150] }]))).toBeNull();
    expect(stepTestFromSamples(recording([3, 3.5, 4], [130, 150, 170]))).toBeNull();
    expect(stepTestFromSamples(recording([3, 3.4, 3.8, 4.2], [130, 145, 160, 175], { restS: 300 }))).toBeNull();
    expect(stepTestFromSamples([])).toBeNull();
    expect(stepTestFromSamples(undefined)).toBeNull();
  });
});

describe("heart rate and pace", () => {
  const now = test([[3, 130], [3.5, 150], [4, 170]]);

  it("known heart rate → pace, linear in speed: 160 is halfway between 3.5 and 4 m/s", () => {
    expect(paceAtHr(now, 160)).toEqual({ kind: "at", paceSPerKm: 1000 / 3.75 });
    expect(paceAtHr(now, 150)).toEqual({ kind: "at", paceSPerKm: 1000 / 3.5 });
    expect(paceAtHr(now, 175)).toEqual({ kind: "notReached" });
    expect(paceAtHr(now, 120)).toEqual({ kind: "above" });
    expect(paceAtHr(test([[3, null], [3.5, 150]]), 150)).toBeNull();
  });

  it("pace → heart rate; no guessing outside the test, 1.5% slack at its ends", () => {
    expect(hrAtPace(now, 1000 / 3.25)).toBeCloseTo(140, 6);
    expect(hrAtPace(now, 1000 / 2.97)).toBe(130);
    expect(hrAtPace(now, 1000 / 2.9)).toBeNull();
    expect(hrAtPace(now, 1000 / 4.1)).toBeNull();
  });

  it("compares with earlier tests at the paces of the current one", () => {
    // Earlier: 3.25 m/s → 145, 3.75 → 165. At 3.5 m/s: 155, so 150 now is 5 lower.
    const rows = compareStepTests(now, [test([[3.25, 145], [3.75, 165]])]);
    expect(rows.map((r) => [r.hr, r.earlier[0]])).toEqual([
      [130, { hr: null, diff: null }],
      [150, { hr: 155, diff: -5 }],
      [170, { hr: null, diff: null }],
    ]);
  });
});

describe("lactate typed by the user", () => {
  // Speeds 3, 3.5 … 5 m/s = x 0–4 (half-metre steps); heart rate 130 + 10x.
  const five = test([[3, 130], [3.5, 140], [4, 150], [4.5, 160], [5, 170]]);

  it("fixed 4 mmol/l: between 3 (4 m/s) and 5 (4.5 m/s) → 4.25 m/s, heart rate 155", () => {
    const r = lactateReading(five, [1, 1.5, 3, 5, 9])!;
    expect(r.fixed4).toMatchObject({ kind: "at" });
    if (r.fixed4?.kind !== "at") throw new Error("expected a crossing");
    expect(r.fixed4.reading.paceSPerKm).toBeCloseTo(1000 / 4.25, 6);
    expect(r.fixed4.reading.hr).toBeCloseTo(155, 6);
  });

  it("4 mmol/l not reached or passed before the first step", () => {
    expect(lactateReading(five, [1, 1.2, 1.5, 2, 3])!.fixed4).toEqual({ kind: "notReached" });
    expect(lactateReading(five, [4.5, 5, 6, 7, 8])!.fixed4).toEqual({ kind: "above" });
  });

  it("Dmax on an exact cubic 1 + x³/8: 3x²/8 = chord slope 2 → x = 4/√3, speed 3 + x/2", () => {
    const r = lactateReading(five, [1, 1.125, 2, 4.375, 9])!;
    const x = 4 / Math.sqrt(3);
    expect(r.dmax!.paceSPerKm).toBeCloseTo(1000 / (3 + x / 2), 4);
    expect(r.dmax!.hr).toBeCloseTo(130 + 10 * x, 4);
  });

  it("no Dmax from four values or a straight line; missing and impossible values are skipped", () => {
    expect(lactateReading(five, [1, 1.125, 2, null, 9])).toMatchObject({ points: 4, dmax: null });
    expect(lactateReading(five, [1, 2, 3, 4, 5])!.dmax).toBeNull();
    expect(lactateReading(five, [1, 2, 0, 45, null])!.points).toBe(2);
    expect(lactateReading(five, [null, null, 3, null, null])).toBeNull();
  });
});
