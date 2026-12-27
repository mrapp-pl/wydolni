import { Encoder, Profile, type Mesg } from "@garmin/fitsdk";
import { describe, expect, it } from "vitest";
import { detectIntervals } from "./activity-analysis";
import { fitRpe, parseFit, fitSport } from "./activity-fit";
import { syntheticSamples } from "./activity-fixtures";
import { mergeActivities } from "./activity-merge";
import { peekFit } from "./activity-fit-peek";
import { ActivityParseError, prepareImport, summarizeActivity } from "./activity-model";
import { applyStravaMeta } from "./strava-export";

const START = new Date("2026-11-02T06:30:00.000Z");
const DEG_TO_SEMICIRCLE = 2 ** 31 / 180;
const MESG = Profile.MesgNum as Record<"FILE_ID" | "EVENT" | "RECORD" | "LAP" | "SESSION" | "ACTIVITY" | "WORKOUT" | "WORKOUT_STEP", number>;

interface SessionLap {
  s: number;
  m: number;
  step?: number;
  intensity?: string;
}

/** Invented structured session as a watch writes it: workout name and steps, one lap per step, effort rating. */
function workoutFit(options: { name?: string; rpe?: number; steps?: { intensity: string }[]; laps: SessionLap[] }): Uint8Array {
  const at = (t: number) => new Date(START.getTime() + t * 1000);
  const encoder = new Encoder();
  const put = (mesgNum: number, fields: Record<string, unknown>) => encoder.onMesg(mesgNum, fields as Mesg);
  put(MESG.FILE_ID, { type: "activity", manufacturer: "development", product: 1, timeCreated: START, serialNumber: 1234 });
  if (options.name !== undefined) put(MESG.WORKOUT, { wktName: options.name, sport: "running", numValidSteps: options.steps?.length ?? 0 });
  options.steps?.forEach((s, i) => put(MESG.WORKOUT_STEP, { messageIndex: i, durationType: "open", targetType: "open", intensity: s.intensity }));
  const samples = syntheticSamples(options.laps.map((l) => ({ durationS: l.s, speed: l.m / l.s, hr: [140, 160] as [number, number] })), { withDistance: true });
  for (const s of samples) {
    put(MESG.RECORD, { timestamp: at(s.t), positionLat: Math.round(s.lat! * DEG_TO_SEMICIRCLE), positionLong: Math.round(s.lon! * DEG_TO_SEMICIRCLE), distance: s.dist, heartRate: s.hr });
  }
  let t = 0;
  for (const l of options.laps) {
    put(MESG.LAP, {
      timestamp: at(t + l.s),
      startTime: at(t),
      totalElapsedTime: l.s,
      totalTimerTime: l.s,
      totalDistance: l.m,
      avgHeartRate: 150,
      maxHeartRate: 160,
      lapTrigger: "time",
      ...(l.intensity ? { intensity: l.intensity } : {}),
      ...(l.step !== undefined ? { wktStepIndex: l.step } : {}),
    });
    t += l.s;
  }
  put(MESG.SESSION, {
    timestamp: at(t),
    startTime: START,
    sport: "running",
    subSport: "generic",
    totalElapsedTime: t,
    totalTimerTime: t,
    totalDistance: options.laps.reduce((sum, l) => sum + l.m, 0),
    ...(options.rpe !== undefined ? { workoutRpe: options.rpe } : {}),
  });
  put(MESG.ACTIVITY, { timestamp: at(t), numSessions: 1, type: "manual", totalTimerTime: t });
  return encoder.close();
}

/** Syntetyczny plik FIT: 10 min po 5:00/km, 2 okrążenia, podsumowanie sesji. */
function syntheticFit(options: { type?: string } = {}): Uint8Array {
  const samples = syntheticSamples([{ durationS: 600, speed: 1000 / 300, hr: [130, 150], cad: 172 }], { withDistance: true });
  const at = (t: number) => new Date(START.getTime() + t * 1000);
  const encoder = new Encoder();
  const put = (mesgNum: number, fields: Record<string, unknown>) => encoder.onMesg(mesgNum, fields as Mesg);
  put(MESG.FILE_ID, {
    type: options.type ?? "activity",
    manufacturer: "development",
    product: 1,
    timeCreated: START,
    serialNumber: 1234,
  });
  put(MESG.EVENT, { timestamp: START, event: "timer", eventType: "start" });
  for (const s of samples) {
    put(MESG.RECORD, {
      timestamp: at(s.t),
      positionLat: Math.round(s.lat! * DEG_TO_SEMICIRCLE),
      positionLong: Math.round(s.lon! * DEG_TO_SEMICIRCLE),
      distance: s.dist,
      enhancedSpeed: 1000 / 300,
      enhancedAltitude: s.ele,
      heartRate: s.hr,
      cadence: 86,
    });
  }
  for (const [i, from] of [0, 300].entries()) {
    put(MESG.LAP, {
      timestamp: at(from + 300),
      startTime: at(from),
      totalElapsedTime: 300,
      totalTimerTime: 300,
      totalDistance: 1000,
      avgHeartRate: 135 + i * 10,
      maxHeartRate: 140 + i * 10,
      avgCadence: 86,
      lapTrigger: "distance",
    });
  }
  put(MESG.SESSION, {
    timestamp: at(600),
    startTime: START,
    sport: "running",
    subSport: "generic",
    totalElapsedTime: 600,
    totalTimerTime: 598,
    totalDistance: 2001.5,
    avgHeartRate: 140,
    maxHeartRate: 150,
    avgCadence: 86,
    totalAscent: 3,
    totalDescent: 1,
  });
  put(MESG.ACTIVITY, { timestamp: at(600), numSessions: 1, type: "manual", totalTimerTime: 598 });
  return encoder.close();
}

describe("peekFit", () => {
  it("agrees with the full decoder on start, distance and effort rating", () => {
    for (const bytes of [syntheticFit(), workoutFit({ rpe: 70, laps: [{ s: 60, m: 200 }, { s: 60, m: 201 }] })]) {
      const parsed = parseFit(bytes);
      expect(peekFit(bytes)).toEqual({ type: 4, startedAt: parsed.startedAt, distanceM: parsed.device.distanceM, rpe: parsed.rpe ?? null });
    }
  });

  it("recognises a file that is not a workout, and one that is not FIT", () => {
    expect(peekFit(syntheticFit({ type: "monitoringB" }))?.type).toBe(32);
    expect(peekFit(new TextEncoder().encode("<gpx>nothing like a FIT file</gpx>"))).toBeNull();
    expect(peekFit(new Uint8Array())).toBeNull();
  });

  it("never throws on a cut or damaged file", () => {
    const bytes = syntheticFit();
    for (let cut = 0; cut < 400; cut += 7) expect(() => peekFit(bytes.subarray(0, cut))).not.toThrow();
    for (let at = 12; at < 400; at += 3) {
      const damaged = bytes.slice();
      damaged[at] = damaged[at]! ^ 0xff;
      expect(() => peekFit(damaged)).not.toThrow();
    }
  });
});

describe("parseFit", () => {
  it("dekoduje rekordy, okrążenia i podsumowanie sesji", () => {
    const parsed = parseFit(syntheticFit());
    expect(parsed).toMatchObject({ format: "fit", sport: "run", startedAt: START.toISOString(), title: null });
    expect(parsed.samples).toHaveLength(601);
    const s = parsed.samples[100]!;
    expect(s.t).toBe(100);
    expect(s.lat!).toBeCloseTo(52.2, 5);
    expect(s.dist!).toBeCloseTo(333.33, 1);
    expect(s.spd!).toBeCloseTo(3.333, 2);
    expect(s.cad).toBe(172); // kadencja na jedną nogę → kroki/min
    expect(s.hr).toBeGreaterThan(130);
    expect(parsed.laps).toHaveLength(2);
    expect(parsed.laps[1]).toMatchObject({ startT: 300, timerS: 300, distanceM: 1000, avgHr: 145, avgCadence: 172, trigger: "distance" });
    expect(parsed.device).toMatchObject({ durationS: 598, elapsedS: 600, distanceM: 2001.5, avgHr: 140, maxHr: 150, avgCadence: 172, elevationGainM: 3 });

    const totals = summarizeActivity(parsed);
    expect(totals).toMatchObject({ durationS: 598, distanceM: 2001.5, avgHr: 140 });
  });

  it("przyjmuje ArrayBuffer", () => {
    const bytes = syntheticFit();
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    expect(parseFit(buffer).samples.length).toBe(601);
  });

  it("błędy z kodem: pusty, nie-FIT, plik bez aktywności", () => {
    const code = (fn: () => unknown) => {
      try {
        fn();
        return "brak błędu";
      } catch (error) {
        return error instanceof ActivityParseError ? error.code : String(error);
      }
    };
    expect(code(() => parseFit(new Uint8Array()))).toBe("EMPTY");
    expect(code(() => parseFit(new TextEncoder().encode("<gpx></gpx> to nie jest plik FIT")))).toBe("NOT_FIT");
    expect(code(() => parseFit(syntheticFit({ type: "course" })))).toBe("NOT_ACTIVITY");
  });
});

describe("parseFit — what the runner and the workout added", () => {
  const easy = [{ s: 600, m: 2000 }];

  it("effort rating: 0–100 on the watch → 1–10; skipped or missing question = no rating", () => {
    expect([10, 40, 70, 100].map(fitRpe)).toEqual([1, 4, 7, 10]);
    expect([3, 34, 35, 96].map(fitRpe)).toEqual([1, 3, 4, 10]);
    expect([0, -10, 110, 255, Number.NaN, null, undefined, "70"].map(fitRpe)).toEqual(Array(8).fill(null));
    expect(parseFit(workoutFit({ rpe: 70, laps: easy })).rpe).toBe(7);
    expect(parseFit(workoutFit({ rpe: 0, laps: easy })).rpe).toBeNull();
    expect(parseFit(workoutFit({ laps: easy })).rpe).toBeNull();
    expect(prepareImport(parseFit(workoutFit({ rpe: 70, laps: easy }))).rpe).toBe(7);
  });

  it("workout name becomes the title; a blank one does not", () => {
    expect(parseFit(workoutFit({ name: "  Podbiegi  8×200 m ", laps: easy })).title).toBe("Podbiegi 8×200 m");
    expect(parseFit(workoutFit({ name: "   ", laps: easy })).title).toBeNull();
    expect(parseFit(workoutFit({ laps: easy })).title).toBeNull();
  });

  it("the Strava name wins over the workout name, the rating from the watch stays", () => {
    const parsed = parseFit(workoutFit({ name: "Interwały", rpe: 80, laps: easy }));
    const meta = { id: "1", date: null, name: "Tor z klubem", type: null, sport: null, filename: "activities/1.fit.gz" };
    expect(applyStravaMeta(parsed, meta)).toMatchObject({ title: "Tor z klubem", rpe: 8 });
    expect(applyStravaMeta(parsed, { ...meta, name: null })).toMatchObject({ title: "Interwały", rpe: 8 });
  });

  it("two files of one workout: the rating given at the end counts", () => {
    const first = parseFit(workoutFit({ rpe: 30, laps: easy }));
    const second = { ...parseFit(workoutFit({ rpe: 80, laps: easy })), startedAt: new Date(START.getTime() + 900_000).toISOString() };
    expect(mergeActivities(first, second).rpe).toBe(8);
    expect(mergeActivities(first, { ...second, rpe: null }).rpe).toBe(3);
  });

  it("laps carry the step and its role; the step fills in what the lap does not say", () => {
    const steps = ["warmup", "active", "recovery"].map((intensity) => ({ intensity }));
    const parsed = parseFit(workoutFit({ steps, laps: [{ s: 60, m: 180, step: 0 }, { s: 60, m: 300, step: 1, intensity: "active" }, { s: 60, m: 150, step: 2, intensity: "active" }, { s: 60, m: 150, step: 1, intensity: "rest" }] }));
    expect(parsed.laps.map((l) => [l.wktStep, l.intensity])).toEqual([[0, "warmup"], [1, "active"], [2, "recovery"], [1, "rest"]]);
    expect(parseFit(syntheticFit()).laps[0]).not.toHaveProperty("wktStep");
  });

  it("file → saved stream → intervals: 4 × 400 m with 60 s jog", () => {
    const steps = ["warmup", "active", "rest", "cooldown"].map((intensity) => ({ intensity }));
    const set = Array.from({ length: 4 }, () => [{ s: 88, m: 400, step: 1, intensity: "active" }, { s: 60, m: 130, step: 2, intensity: "rest" }]).flat();
    const saved = prepareImport(parseFit(workoutFit({ steps, laps: [{ s: 600, m: 1800, step: 0, intensity: "warmup" }, ...set, { s: 300, m: 900, step: 3, intensity: "cooldown" }] })));
    const stored = JSON.parse(JSON.stringify(saved)) as typeof saved; // laps are kept as JSON
    const r = detectIntervals(stored.samples, { laps: stored.laps })!;
    expect(r.reps.map((x) => [x.distanceM, x.durationS])).toEqual(Array(4).fill([400, 88]));
    expect(r.reps[0]!.paceSPerKm).toBeCloseTo(220, 6); // 88 s / 0.4 km
    expect(r.rests.map((x) => x.durationS)).toEqual([60, 60, 60]);
  });
});

describe("fitSport", () => {
  it("sport i podtyp", () => {
    expect(fitSport("running", "treadmill")).toBe("treadmill");
    expect(fitSport("running", "trail")).toBe("trail_run");
    expect(fitSport("running", "generic")).toBe("run");
    expect(fitSport("cycling", "road")).toBe("ride");
    expect(fitSport("training", "strengthTraining")).toBe("strength");
    expect(fitSport(undefined, undefined)).toBe("run");
  });
});
