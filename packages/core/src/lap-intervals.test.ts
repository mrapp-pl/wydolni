import { describe, expect, it } from "vitest";
import { detectIntervals } from "./activity-analysis";
import { syntheticSamples, type SyntheticSegment } from "./activity-fixtures";
import { downsampleSamples, type ActivityLap } from "./activity-model";
import { lapStructure } from "./lap-intervals";

/** One lap as the watch writes it: seconds, metres, role, workout step, what closed it. */
type L = { s: number; m: number | null; intensity?: string; step?: number; trigger?: string; pausedS?: number };

/** Laps back to back from the start of the activity. All sessions here are invented. */
function laps(list: readonly L[]): ActivityLap[] {
  let t = 0;
  return list.map((l) => {
    const elapsedS = l.s + (l.pausedS ?? 0);
    const lap: ActivityLap = {
      startT: Math.round(t),
      elapsedS,
      timerS: l.s,
      distanceM: l.m,
      avgHr: null,
      maxHr: null,
      avgPower: null,
      avgCadence: null,
      trigger: l.trigger ?? "time",
      ...(l.intensity ? { intensity: l.intensity } : {}),
      ...(l.step !== undefined ? { wktStep: l.step } : {}),
    };
    t += elapsedS;
    return lap;
  });
}

/** The recording that goes with the laps, thinned to one sample per 5 s like a saved activity. */
const record = (list: readonly L[], options: { noGps?: boolean } = {}) =>
  downsampleSamples(
    syntheticSamples(
      list.map((l): SyntheticSegment => ({ durationS: l.s, speed: (l.m ?? 0) / l.s, hr: [140, 150] })),
      { withDistance: true, ...options },
    ),
  );

const times = (n: number, ...block: L[]): L[] => Array.from({ length: n }, () => block).flat();
const analyse = (list: readonly L[], options: { noGps?: boolean } = {}) => detectIntervals(record(list, options), { laps: laps(list) });
const round = (xs: readonly number[]) => xs.map((x) => Math.round(x));

const WARM: L = { s: 720, m: 2000, intensity: "warmup", step: 0 };
const COOL: L = { s: 600, m: 1600, intensity: "cooldown", step: 9 };

describe("detectIntervals with watch laps — sessions the speed detector got wrong", () => {
  it("6 × (1 km fast / 1 km float), every step labelled active: 6 reps of 1000 m, 5 floats", () => {
    // fast 230 s/km, float 260 s/km
    const list = [WARM, ...times(6, { s: 230, m: 1000, intensity: "active", step: 1, trigger: "distance" }, { s: 260, m: 1000, intensity: "active", step: 2, trigger: "distance" }), COOL];
    const r = analyse(list)!;
    expect(r.source).toBe("laps");
    expect(r.reps.map((x) => x.distanceM)).toEqual([1000, 1000, 1000, 1000, 1000, 1000]);
    expect(r.reps.map((x) => x.durationS)).toEqual([230, 230, 230, 230, 230, 230]);
    expect(r.reps[0]).toMatchObject({ index: 1, startT: 720, endT: 950, paceSPerKm: 230 });
    expect(r.rests).toHaveLength(5);
    expect(r.rests[0]).toMatchObject({ afterRep: 1, startT: 950, endT: 1210, durationS: 260, distanceM: 1000, stationary: false });
    expect(r.spread).toMatchObject({ avgPaceSPerKm: 230, rangeSPerKm: 0, lastVsFirstSPerKm: 0 });
  });

  it("the same session with the float labelled as recovery", () => {
    const list = [WARM, ...times(6, { s: 230, m: 1000, intensity: "interval", step: 1 }, { s: 260, m: 1000, intensity: "recovery", step: 2 }), COOL];
    expect(analyse(list)!.reps.map((x) => x.distanceM)).toEqual([1000, 1000, 1000, 1000, 1000, 1000]);
  });

  it("8 × 200 m uphill, jog down faster than the climb: exact 200 m", () => {
    const list = [WARM, ...times(8, { s: 62.4, m: 200, intensity: "active", step: 1, trigger: "distance" }, { s: 70, m: 230, intensity: "rest", step: 2 }), COOL];
    const r = analyse(list)!;
    expect(r.reps.map((x) => x.distanceM)).toEqual(Array(8).fill(200));
    expect(r.reps[7]!.durationS).toBe(62.4);
    expect(r.reps[0]!.paceSPerKm).toBeCloseTo(312, 6); // 62.4 s / 0.2 km
    expect(r.rests.every((x) => x.durationS === 70 && x.distanceM === 230)).toBe(true);
  });

  it("10 × (20 s / 30 s) strides after an easy run: 10 reps, the easy run is not one of them", () => {
    const easy = times(6, { s: 330, m: 1000, intensity: "active", step: 0, trigger: "distance" });
    const list = [...easy, ...times(10, { s: 20, m: 100, intensity: "active", step: 1 }, { s: 30, m: 60, intensity: "rest", step: 2 })];
    const r = analyse(list)!;
    expect(r.reps).toHaveLength(10);
    expect(r.reps[0]).toMatchObject({ startT: 1980, durationS: 20, distanceM: 100, paceSPerKm: 200 });
    expect(r.rests).toHaveLength(9);
    expect(r.rests.map((x) => x.durationS)).toEqual(Array(9).fill(30));
  });

  it("30 s / 45 s: no extra rep from running home after the last step", () => {
    const list = [
      WARM,
      ...times(12, { s: 30, m: 150, intensity: "active", step: 1 }, { s: 45, m: 120, intensity: "active", step: 2 }),
      COOL,
      { s: 60, m: 290, intensity: "active", trigger: "sessionEnd" },
    ];
    const r = analyse(list)!;
    expect(r.reps).toHaveLength(12);
    expect(r.rests.map((x) => x.durationS)).toEqual(Array(11).fill(45));
  });
});

describe("detectIntervals with watch laps — what is not a repetition", () => {
  it("easy run with 1 km auto-laps, also with uneven pace: no intervals", () => {
    const even = times(10, { s: 330, m: 1000, trigger: "distance" });
    const uneven = [300, 345, 298, 350, 301, 340, 299].map((s): L => ({ s, m: 1000, intensity: "active", trigger: "distance" }));
    expect(lapStructure(laps(even))).toBeNull();
    expect(analyse(even)).toBeNull();
    expect(lapStructure(laps(uneven))).toBeNull();
    expect(analyse(uneven)).toBeNull();
  });

  it("easy run from a workout (warm-up, one step with auto-laps, cool-down): no intervals", () => {
    const list = [WARM, ...times(8, { s: 330, m: 1000, intensity: "active", step: 1, trigger: "distance" }), COOL];
    expect(analyse(list)).toBeNull();
  });

  it("progression run (steps without any rest): no structure", () => {
    const list = [WARM, { s: 600, m: 2000, intensity: "active", step: 1 }, { s: 560, m: 2000, intensity: "active", step: 2 }, { s: 520, m: 2000, intensity: "active", step: 3 }, COOL];
    expect(lapStructure(laps(list))).toBeNull();
  });

  it("warm-up run labelled active, joined to hill reps of similar speed: dropped", () => {
    const list = [
      { s: 300, m: 800, intensity: "warmup", step: 0 },
      { s: 1500, m: 4700, intensity: "active", step: 1 },
      ...times(6, { s: 60, m: 190, intensity: "active", step: 2 }, { s: 75, m: 190, intensity: "rest", step: 3 }),
    ];
    expect(round(analyse(list)!.reps.map((x) => x.distanceM))).toEqual(Array(6).fill(190));
  });

  it("jog between two sets labelled active counts as rest", () => {
    const set = times(3, { s: 90, m: 400, intensity: "active", step: 1 }, { s: 60, m: 120, intensity: "rest", step: 2 });
    const list = [WARM, ...set, { s: 240, m: 700, intensity: "active", step: 4 }, ...set, COOL];
    const r = analyse(list)!;
    expect(r.reps).toHaveLength(6);
    expect(r.rests[2]).toMatchObject({ durationS: 300, distanceM: 820 }); // 60 + 240 s, 120 + 700 m
  });

  it("a tempo run before short reps stays a rep", () => {
    const list = [WARM, { s: 1200, m: 5000, intensity: "active", step: 1 }, { s: 180, m: 400, intensity: "rest", step: 2 }, ...times(4, { s: 60, m: 280, intensity: "active", step: 3 }, { s: 60, m: 140, intensity: "rest", step: 4 }), COOL];
    expect(analyse(list)!.reps.map((x) => x.distanceM)).toEqual([5000, 280, 280, 280, 280]);
  });
});

describe("detectIntervals with watch laps — details", () => {
  it("pyramid without repeated steps", () => {
    const rest = (step: number): L => ({ s: 60, m: 150, intensity: "recovery", step });
    const list = [WARM, { s: 60, m: 300, intensity: "active", step: 1 }, rest(2), { s: 120, m: 580, intensity: "active", step: 3 }, rest(4), { s: 180, m: 850, intensity: "active", step: 5 }, rest(6), { s: 120, m: 580, intensity: "active", step: 7 }, rest(8), { s: 60, m: 300, intensity: "active", step: 10 }, COOL];
    expect(analyse(list)!.reps.map((x) => x.durationS)).toEqual([60, 120, 180, 120, 60]);
  });

  it("auto-laps inside a 3 km rep are joined; two steps without a rest between them give an empty rest", () => {
    const km: L = { s: 240, m: 1000, intensity: "active", step: 1, trigger: "distance" };
    const list = [WARM, km, km, km, { s: 220, m: 1000, intensity: "active", step: 2 }, { s: 180, m: 400, intensity: "rest", step: 3 }, km, km, km, { s: 220, m: 1000, intensity: "active", step: 2 }, COOL];
    const r = analyse(list)!;
    expect(r.reps.map((x) => [x.distanceM, x.durationS])).toEqual([[3000, 720], [1000, 220], [3000, 720], [1000, 220]]);
    expect(r.rests.map((x) => x.durationS)).toEqual([0, 180, 0]);
    expect(r.rests[0]!.hrDrop).toBeNull();
  });

  it("standing rest with the stopwatch stopped keeps its real length", () => {
    const list = [WARM, ...times(4, { s: 180, m: 900, intensity: "active", step: 1 }, { s: 5, m: 5, pausedS: 85, intensity: "rest", step: 2 }), COOL];
    const r = detectIntervals([], { laps: laps(list) })!;
    expect(r.rests[0]).toMatchObject({ durationS: 90, distanceM: 5, stationary: true });
  });

  it("lap-button session without a workout: warm-up auto-laps and the cool-down stay out", () => {
    const list = [
      ...times(2, { s: 340, m: 1000, trigger: "distance" }),
      { s: 100, m: 290, trigger: "manual" },
      ...times(4, { s: 95, m: 400, trigger: "manual" }, { s: 90, m: 200, trigger: "manual" }),
      { s: 95, m: 400, trigger: "manual" },
      { s: 700, m: 2000, trigger: "sessionEnd" },
    ];
    const r = analyse(list)!;
    expect(r.source).toBe("laps");
    expect(r.reps.map((x) => x.distanceM)).toEqual([400, 400, 400, 400, 400]);
    expect(r.rests).toHaveLength(4);
  });

  it("a few button presses on an even run are not intervals", () => {
    const list = [310, 322, 305, 318, 312].map((s): L => ({ s, m: 1000, trigger: "manual" }));
    expect(analyse(list)).toBeNull();
  });

  it("treadmill with nonsense distances: time only, no invented pace", () => {
    const metres = [31, 118, 64, 95, 22, 80];
    const list = [{ ...WARM }, ...metres.flatMap((m): L[] => [{ s: 20, m, intensity: "active", step: 1 }, { s: 30, m: 70, intensity: "rest", step: 2 }])];
    const r = analyse(list, { noGps: true })!;
    expect(r.reps.map((x) => [x.durationS, x.distanceM, x.paceSPerKm])).toEqual(Array(6).fill([20, 0, 0]));
    expect(r.rests[0]).toMatchObject({ durationS: 30, stationary: false });
    expect(r.spread).toMatchObject({ avgPaceSPerKm: 0, fastestPaceSPerKm: 0, slowestPaceSPerKm: 0, lastVsFirstSPerKm: 0 });
  });

  it("treadmill with believable distances keeps them", () => {
    const list = [WARM, ...times(5, { s: 180, m: 750, intensity: "active", step: 1 }, { s: 90, m: 220, intensity: "rest", step: 2 }), COOL];
    expect(analyse(list, { noGps: true })!.reps.map((x) => x.distanceM)).toEqual(Array(5).fill(750));
  });

  it("outdoors a missing lap distance is read from the recording", () => {
    const list = [WARM, ...times(3, { s: 180, m: 900, intensity: "active", step: 1 }, { s: 90, m: 225, intensity: "rest", step: 2 }), COOL];
    const noDistance = laps(list).map((l) => ({ ...l, distanceM: null }));
    const r = detectIntervals(record(list), { laps: noDistance })!;
    // the saved recording has a point every 5 s, so a boundary may be off by a few metres
    for (const rep of r.reps) expect(Math.abs(rep.distanceM - 900)).toBeLessThanOrEqual(10);
  });

  it("rows saved before the new fields: same result as without laps", () => {
    const list = [{ s: 900, m: 2700 }, ...times(6, { s: 180, m: 900 }, { s: 90, m: 225 }), { s: 600, m: 1800 }];
    const samples = record(list);
    const old = detectIntervals(samples, { laps: laps(list) })!;
    expect(old.source).toBe("speed");
    expect(old.reps).toHaveLength(6);
    expect(old).toEqual(detectIntervals(samples));
    for (const none of [[], null, undefined]) expect(detectIntervals(samples, { laps: none })).toEqual(old);
  });

  it("an explicit pace threshold keeps the speed detector", () => {
    const list = [WARM, ...times(4, { s: 180, m: 900, intensity: "active", step: 1 }, { s: 90, m: 225, intensity: "rest", step: 2 }), COOL];
    expect(detectIntervals(record(list), { laps: laps(list), thresholdPaceSPerKm: 240 })!.source).toBe("speed");
  });
});
