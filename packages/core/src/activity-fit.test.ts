import { Encoder, Profile, type Mesg } from "@garmin/fitsdk";
import { describe, expect, it } from "vitest";
import { parseFit, fitSport } from "./activity-fit";
import { syntheticSamples } from "./activity-fixtures";
import { ActivityParseError, summarizeActivity } from "./activity-model";

const START = new Date("2026-11-02T06:30:00.000Z");
const DEG_TO_SEMICIRCLE = 2 ** 31 / 180;
const MESG = Profile.MesgNum as Record<"FILE_ID" | "EVENT" | "RECORD" | "LAP" | "SESSION" | "ACTIVITY", number>;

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
