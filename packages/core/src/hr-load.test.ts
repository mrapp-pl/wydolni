import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import {
  banisterImpulse,
  HR_LOAD_RULES,
  hrEffort,
  resolveHrLoadInputs,
  THRESHOLD_HRMAX_SHARE,
  THRESHOLD_RPE,
  type HrLoadProfile,
} from "./hr-load";
import { loadSeries, loadStatus, ratingScale, sessionLoad, type LoadActivity } from "./training-load";

// Reserve 100 bpm, so the share of the reserve reads straight from the heart rate: 130 bpm = 0.70, threshold 0.80.
const PROFILE: HrLoadProfile = { hrMax: 160, hrRest: 60, hrThreshold: 140, assumed: { hrMax: false, hrRest: false, hrThreshold: false } };
const run = (avgHr: number | null, min = 60, extra: Partial<LoadActivity> = {}): LoadActivity => ({
  date: "2026-12-01",
  durationS: min * 60,
  rpe: null,
  sport: "run",
  avgHr,
  ...extra,
});
const ready = (input: Parameters<typeof resolveHrLoadInputs>[0]): HrLoadProfile => {
  const r = resolveHrLoadInputs(input);
  if (r.kind !== "ready") throw new Error(r.kind);
  return r.profile;
};

describe("banisterImpulse (hand-computed)", () => {
  it("minutes × x × 0.64 × e^(1.92x)", () => {
    // 60 × 0.7 × 0.64 × e^1.344 = 26.88 × 3.83434 = 103.07
    expect(banisterImpulse(60, 0.7)).toBeCloseTo(103.07, 1);
    // HRmax 200, rest 40, 30 min at 130 bpm: x = 0.5625; 30 × 0.5625 × 0.64 × e^1.08 = 10.8 × 2.94468 = 31.80
    expect(banisterImpulse(30, (130 - 40) / 160)).toBeCloseTo(31.8, 1);
    expect(banisterImpulse(60, 0)).toBe(0);
  });
});

describe("hrEffort: one scale with RPE", () => {
  it("an hour at threshold heart rate = 60 × the threshold RPE", () => {
    expect(THRESHOLD_RPE).toBe(8);
    expect(hrEffort(run(140), PROFILE)).toBeCloseTo(8, 9);
    expect(sessionLoad(run(140), PROFILE)).toEqual({ load: 480, estimated: false, source: "hr" });
  });

  it("hand-computed values below and above threshold", () => {
    // x = 0.7: 8 × (0.7/0.8) × e^(1.92 × −0.1) = 7 × 0.825307 = 5.7771
    expect(hrEffort(run(130), PROFILE)).toBeCloseTo(5.7771, 3);
    // x = 0.5: 8 × 0.625 × e^(1.92 × −0.3) = 5 × 0.562142 = 2.8107
    expect(hrEffort(run(110), PROFILE)).toBeCloseTo(2.8107, 3);
    // x = 0.9: 8 × 1.125 × e^(0.192) = 9 × 1.211670 = 10.905 → capped at 10
    expect(hrEffort(run(150), PROFILE)).toBe(HR_LOAD_RULES.maxEffort);
  });

  it("rises with heart rate and linearly with time", () => {
    let prev = 0;
    for (let hr = 70; hr <= 160; hr++) {
      const e = hrEffort(run(hr), PROFILE)!;
      expect(e).toBeGreaterThanOrEqual(prev);
      expect(e).toBeLessThanOrEqual(10);
      prev = e;
    }
    expect(sessionLoad(run(120, 90), PROFILE).load).toBeCloseTo(1.5 * sessionLoad(run(120, 60), PROFILE).load, 9);
  });

  it("falls back on implausible or unusable heart rate", () => {
    for (const hr of [null, Number.NaN, Number.POSITIVE_INFINITY, 0, -5, 60, 69, 161, 250]) expect(hrEffort(run(hr), PROFILE), String(hr)).toBeNull();
    expect(hrEffort(run(130, 4.9), PROFILE)).toBeNull();
    expect(hrEffort(run(130, 5), PROFILE)).not.toBeNull();
    expect(hrEffort(run(130, Number.NaN), PROFILE)).toBeNull();
    for (const sport of ["strength", "swim", "other"]) expect(hrEffort(run(130, 60, { sport }), PROFILE), sport).toBeNull();
    for (const sport of ["run", "trail_run", "treadmill", "walk", "hike", "ride"]) expect(hrEffort(run(130, 60, { sport }), PROFILE), sport).not.toBeNull();
  });
});

describe("sessionLoad: heart rate, then rating, then guess", () => {
  it("picks the source in that order", () => {
    expect(sessionLoad(run(140, 60, { rpe: 3 }), PROFILE).source).toBe("hr");
    expect(sessionLoad(run(200, 60, { rpe: 3 }), PROFILE)).toEqual({ load: 180, estimated: false, source: "rpe" });
    expect(sessionLoad(run(200, 60), PROFILE)).toEqual({ load: 240, estimated: true, source: "guess" });
    expect(sessionLoad(run(140, 60, { sport: "strength", estimatedRpe: 7 }), PROFILE)).toEqual({ load: 420, estimated: true, source: "guess" });
  });

  it("never uses heart rate without a profile", () => {
    expect(sessionLoad(run(140, 60, { rpe: 3 })).source).toBe("rpe");
    expect(sessionLoad(run(140, 60), null).source).toBe("guess");
  });
});

describe("resolveHrLoadInputs", () => {
  it("uses the user's data without assumptions", () => {
    expect(ready({ hrMax: 190, lthr: 170, hrRest: 50 })).toEqual({
      hrMax: 190,
      hrRest: 50,
      hrThreshold: 170,
      assumed: { hrMax: false, hrRest: false, hrThreshold: false },
    });
  });

  it("threshold in the order of resolveHrZones: lab LT2, LTHR, share of HRmax", () => {
    // lt2 set, lthr empty: the lab value is the user's own, not an assumption
    const labOnly = ready({ hrMax: 190, lthr: null, lt1: 148, lt2: 166, hrRest: 50 });
    expect([labOnly.hrThreshold, labOnly.assumed.hrThreshold]).toEqual([166, false]);
    expect(ready({ hrMax: 190, lt2: 166 }).hrThreshold).toBe(166);
    // both set and different: the lab test wins
    expect(ready({ hrMax: 190, lthr: 172, lt1: 148, lt2: 166, hrRest: 50 }).hrThreshold).toBe(166);
    // a contradictory lab test (LT1 ≥ LT2) is skipped, as in resolveHrZones
    expect(ready({ hrMax: 190, lthr: 172, lt1: 170, lt2: 166, hrRest: 50 }).hrThreshold).toBe(172);
    const none = ready({ hrMax: 190, lt1: 170, lt2: 166, hrRest: 50 });
    expect([none.hrThreshold, none.assumed.hrThreshold]).toEqual([168, true]);
  });

  it("marks every assumed value", () => {
    expect(THRESHOLD_HRMAX_SHARE).toBeCloseTo(0.885, 9);
    // 190 × 0.885 = 168.15 → 168
    expect(ready({ hrMax: 190 })).toEqual({ hrMax: 190, hrRest: 60, hrThreshold: 168, assumed: { hrMax: false, hrRest: true, hrThreshold: true } });
    // 170 / 0.885 = 192.09 → 192
    expect(ready({ lthr: 170, hrRest: 48 })).toEqual({ hrMax: 192, hrRest: 48, hrThreshold: 170, assumed: { hrMax: true, hrRest: false, hrThreshold: false } });
    expect(ready({ hrMax: 190, hrRest: 140 }).assumed.hrRest).toBe(true);
  });

  it("refuses missing and contradictory data", () => {
    expect(resolveHrLoadInputs({})).toEqual({ kind: "missing" });
    expect(resolveHrLoadInputs({ hrMax: Number.NaN, lthr: 0, hrRest: 50 })).toEqual({ kind: "missing" });
    expect(resolveHrLoadInputs({ hrMax: 170, lthr: 175 })).toEqual({ kind: "implausible" });
    expect(resolveHrLoadInputs({ hrMax: 190, lthr: 110 })).toEqual({ kind: "implausible" });
    expect(resolveHrLoadInputs({ hrMax: 60 })).toEqual({ kind: "implausible" });
  });
});

describe("mixed history: changing the source makes no artificial jump", () => {
  const TO = "2026-12-21";
  const profile = ready({ hrMax: 190, lthr: 170, hrRest: 52 });
  // weekday, minutes, average HR, unit, the rating a runner would give
  const WEEK = [
    [0, 45, 140, "E1", 4],
    [1, 60, 158, "P1", 7],
    [3, 45, 138, "E1", 3],
    [4, 55, 152, "V2", 8],
    [6, 110, 146, "D1", 5],
  ] as const;
  type Kind = "hr" | "rpe" | "import";
  const history = (kind: (index: number, day: number) => Kind): LoadActivity[] => {
    const out: LoadActivity[] = [];
    for (let day = 0; day < 168; day++) {
      for (const [weekday, min, hr, unitCode, rpe] of WEEK) {
        if (day % 7 !== weekday) continue;
        const k = kind(out.length, day);
        out.push({ date: addDays(TO, day - 167), durationS: min * 60, sport: "run", rpe: k === "rpe" ? rpe : null, avgHr: k === "hr" ? hr : null, unitCode: k === "import" ? null : unitCode });
      }
    }
    return out;
  };
  const statusOf = (kind: (index: number, day: number) => Kind) => loadStatus(loadSeries(history(kind), addDays(TO, -83), TO, profile));

  it("the same steady training gives a similar fitness from heart rate and from ratings", () => {
    const hr = statusOf(() => "hr").fitness;
    const rated = statusOf(() => "rpe").fitness;
    expect(Math.abs(hr / rated - 1)).toBeLessThan(0.15);
  });

  it.each<[string, (index: number, day: number) => Kind]>([
    ["every other session", (i) => (i % 2 ? "hr" : "rpe")],
    ["ratings, then heart rate for 4 weeks", (_, d) => (d < 140 ? "rpe" : "hr")],
    ["heart rate, then ratings for a week", (_, d) => (d < 161 ? "hr" : "rpe")],
    ["import without heart rate, then heart rate for a week", (_, d) => (d < 161 ? "import" : "hr")],
    ["heart rate, then import without heart rate for a week", (_, d) => (d < 161 ? "hr" : "import")],
  ])("%s: no spike and no overload state", (_name, kind) => {
    const s = statusOf(kind);
    expect(s.spike).toBe(false);
    expect(["balanced", "productive", "fresh"]).toContain(s.state);
    expect(s.acuteChronic!).toBeGreaterThan(0.8);
    expect(s.acuteChronic!).toBeLessThan(1.2);
  });

  it("counts sessions by source and heart rate that waits for a profile", () => {
    const rows = [run(140), run(null, 60, { rpe: 5 }), run(null), run(140, 60, { sport: "strength" })];
    expect(loadSeries(rows, "2026-12-01", "2026-12-01", PROFILE)).toMatchObject({ sources: { hr: 1, rpe: 1, guess: 2 }, sessions: 4, estimated: 2, hrUnused: 0 });
    expect(loadSeries(rows, "2026-12-01", "2026-12-01")).toMatchObject({ sources: { hr: 0, rpe: 1, guess: 3 }, hrUnused: 1 });
  });
});

describe("a runner who rates easy runs 2 and hard ones 8", () => {
  const TO = "2026-12-21";
  const profile = ready({ hrMax: 190, lthr: 170, hrRest: 52 });
  const ALL_EASY = [[0, 50, 138, 2], [2, 45, 135, 2], [4, 60, 140, 2], [6, 100, 143, 2]] as const;
  const ONE_HARD = [[0, 50, 138, 2], [1, 60, 156, 8], [2, 45, 135, 2], [4, 60, 140, 2], [6, 100, 143, 2]] as const;
  /** 24 weeks, every session rated; heart rate only where `hrOn`. */
  const history = (week: readonly (readonly [number, number, number, number])[], hrOn: (day: number) => boolean): LoadActivity[] =>
    Array.from({ length: 168 }, (_, day) => day).flatMap((day) =>
      week
        .filter(([weekday]) => weekday === day % 7)
        .map(([, min, hr, rpe]) => ({ date: addDays(TO, day - 167), durationS: min * 60, sport: "run", rpe, avgHr: hrOn(day) ? hr : null })),
    );
  const seriesOf = (rows: LoadActivity[]) => loadSeries(rows, addDays(TO, -83), TO, profile);

  it("converts ratings with sessions that have both (hand-computed)", () => {
    // PROFILE: 110 bpm = effort 2.8107 against a rating of 2 → × 1.40535
    const pair = run(110, 60, { rpe: 2 });
    expect(ratingScale([pair, pair, pair], PROFILE)).toBeCloseTo(1.40535, 3);
    expect(ratingScale([pair, pair], PROFILE)).toBeNull();
    expect(ratingScale([pair, pair, pair])).toBeNull();
    const rows = [pair, pair, pair, run(null, 60, { rpe: 2 }), run(null, 60, { rpe: 9 }), run(null, 60, { rpe: 2, sport: "strength" })];
    // 3 × 168.64 + 60 × 2 × 1.40535 + 60 × 10 (capped) + 60 × 2 (strength, unchanged) = 505.93 + 168.64 + 600 + 120
    expect(loadSeries(rows, "2026-12-01", "2026-12-01", PROFILE).points[0]!.load).toBe(1395);
  });

  it.each([7, 14, 28])("heart rate for the last %i days only: no step in the load", (days) => {
    for (const week of [ALL_EASY, ONE_HARD]) {
      for (const recentHr of [true, false]) {
        const s = loadStatus(seriesOf(history(week, (d) => d >= 168 - days === recentHr)));
        expect(s.spike).toBe(false);
        expect(s.state).not.toBe("overreaching");
        expect(Math.abs(s.acuteChronic! - 1)).toBeLessThan(0.05);
      }
    }
  });

  it("without sessions that have both, the scale stays unknown and the step remains (the card asks for ratings)", () => {
    const rows = history(ALL_EASY, (d) => d >= 161).map((a) => (a.avgHr ? { ...a, rpe: null } : a));
    const s = seriesOf(rows);
    expect(s.ratingScale).toBeNull();
    expect(loadStatus(s).acuteChronic!).toBeGreaterThan(1.5);
  });
});
