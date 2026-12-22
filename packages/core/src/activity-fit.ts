// Dekoder plików FIT (Garmin, COROS, Suunto, Wahoo, Polar…) do wspólnego modelu aktywności.
// Bibliotekę @garmin/fitsdk (oficjalny SDK protokołu FIT) zamyka ten jeden plik — gdyby trzeba ją wymienić,
// reszta kodu się nie zmienia. SDK rozwija pola (enhancedSpeed/enhancedAltitude), skaluje wartości
// i scala tętno z komunikatów HR (np. pas tętna zapisany osobno).

import { Decoder, Stream } from "@garmin/fitsdk";
import { sportFromKey } from "./sport-map";
import {
  ActivityParseError,
  isRunLike,
  type ActivityLap,
  type ActivitySample,
  type ActivitySport,
  type ActivityTotals,
  type ParsedActivity,
} from "./activity-model";

type Fields = Record<string, unknown>;

const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

function ms(v: unknown): number | undefined {
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? v.getTime() : undefined;
  return undefined;
}

const SEMICIRCLE_TO_DEG = 180 / 2 ** 31;

/** Sport z komunikatu session/sport FIT (sport + subSport). */
export function fitSport(sport: unknown, subSport: unknown): ActivitySport {
  const s = typeof sport === "string" ? sport : "";
  const sub = typeof subSport === "string" ? subSport : "";
  if (s === "running") {
    if (sub === "treadmill" || sub === "indoorRunning" || sub === "virtualActivity") return "treadmill";
    if (sub === "trail") return "trail_run";
    return "run";
  }
  if (s === "") return "run";
  if (s === "training") return sub === "strengthTraining" ? "strength" : "other";
  return sportFromKey(s);
}

/** Kadencja z FIT: pole całkowite + ułamek; dla biegu urządzenia zapisują ją na jedną nogę. */
function cadence(whole: unknown, fraction: unknown, runLike: boolean): number | undefined {
  const w = num(whole);
  if (w === undefined || w <= 0) return undefined;
  const value = w + (num(fraction) ?? 0);
  return runLike ? value * 2 : value;
}

/** Longest workout name kept as a title (the journal shows one line). */
const TITLE_MAX = 200;

/**
 * FIT `workout_rpe` (0–100 in steps of 10) → the app's 1–10 scale. The watch writes 0 when the runner skipped the
 * question, so 0, a missing field and values outside the scale all mean "not rated".
 */
export function fitRpe(value: unknown): number | null {
  const v = num(value);
  if (v === undefined || v <= 0 || v > 100) return null;
  return Math.max(1, Math.round(v / 10));
}

/** Workout name from the watch as a one-line title; null when empty. */
function workoutTitle(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, TITLE_MAX).trim() || null;
}

/** Lap role: what the lap says, unless it only says the default "active" and the workout step is more precise. */
function lapIntensity(lap: unknown, step: unknown): string | undefined {
  const own = typeof lap === "string" ? lap : undefined;
  const planned = typeof step === "string" ? step : undefined;
  return own === undefined || own === "active" ? (planned ?? own) : own;
}

function toBytes(data: ArrayBuffer | Uint8Array): Uint8Array {
  return data instanceof Uint8Array ? data : new Uint8Array(data);
}

/** Dekoduje plik FIT z aktywnością. Rzuca ActivityParseError z kodem, gdy plik nie jest treningiem. */
export function parseFit(data: ArrayBuffer | Uint8Array): ParsedActivity {
  const bytes = toBytes(data);
  if (bytes.byteLength === 0) throw new ActivityParseError("EMPTY");
  const stream = Stream.fromByteArray(bytes);
  if (!Decoder.isFIT(stream)) throw new ActivityParseError("NOT_FIT");

  const decoder = new Decoder(stream);
  let messages: Record<string, unknown>;
  try {
    const result = decoder.read({
      applyScaleAndOffset: true,
      expandSubFields: true,
      expandComponents: true,
      convertTypesToStrings: true,
      convertDateTimesToDates: true,
      mergeHeartRates: true,
      includeUnknownData: false,
    });
    messages = result.messages as unknown as Record<string, unknown>;
  } catch {
    throw new ActivityParseError("CORRUPT");
  }

  const list = (key: string): Fields[] => {
    const value = messages[key];
    return Array.isArray(value) ? (value as Fields[]) : [];
  };

  const fileId = list("fileIdMesgs")[0];
  if (fileId && typeof fileId.type === "string" && fileId.type !== "activity") throw new ActivityParseError("NOT_ACTIVITY");

  const records = list("recordMesgs").filter((r) => ms(r.timestamp) !== undefined);
  const sessions = list("sessionMesgs");
  const session = sessions[0];
  const sportMsg = list("sportMesgs")[0];
  const sport = fitSport(session?.sport ?? sportMsg?.sport, session?.subSport ?? sportMsg?.subSport);
  const runLike = isRunLike(sport);

  const startMs = ms(session?.startTime) ?? (records[0] ? ms(records[0].timestamp) : undefined);
  if (startMs === undefined) throw new ActivityParseError(records.length || sessions.length ? "NO_TIME" : "EMPTY");

  const samples: ActivitySample[] = records.map((r) => {
    const sample: ActivitySample = { t: (ms(r.timestamp)! - startMs) / 1000 };
    const lat = num(r.positionLat);
    const lon = num(r.positionLong);
    if (lat !== undefined && lon !== undefined) {
      sample.lat = lat * SEMICIRCLE_TO_DEG;
      sample.lon = lon * SEMICIRCLE_TO_DEG;
    }
    const ele = num(r.enhancedAltitude) ?? num(r.altitude);
    if (ele !== undefined) sample.ele = ele;
    const dist = num(r.distance);
    if (dist !== undefined) sample.dist = dist;
    const spd = num(r.enhancedSpeed) ?? num(r.speed);
    if (spd !== undefined) sample.spd = spd;
    const hr = num(r.heartRate);
    if (hr !== undefined && hr > 0) sample.hr = hr;
    const cad = cadence(r.cadence, r.fractionalCadence, runLike);
    if (cad !== undefined) sample.cad = cad;
    const pow = num(r.power);
    if (pow !== undefined) sample.pow = pow;
    return sample;
  });

  const stepIntensity = new Map(list("workoutStepMesgs").map((s, i) => [num(s.messageIndex) ?? i, s.intensity]));
  const laps: ActivityLap[] = list("lapMesgs").map((lap) => {
    const lapStart = ms(lap.startTime);
    const wktStep = num(lap.wktStepIndex);
    const intensity = lapIntensity(lap.intensity, wktStep === undefined ? undefined : stepIntensity.get(wktStep));
    return {
      startT: lapStart !== undefined ? (lapStart - startMs) / 1000 : 0,
      elapsedS: num(lap.totalElapsedTime) ?? 0,
      timerS: num(lap.totalTimerTime) ?? null,
      distanceM: num(lap.totalDistance) ?? null,
      avgHr: num(lap.avgHeartRate) ?? null,
      maxHr: num(lap.maxHeartRate) ?? null,
      avgPower: num(lap.avgPower) ?? null,
      avgCadence: cadence(lap.avgRunningCadence ?? lap.avgCadence, lap.avgFractionalCadence, runLike) ?? null,
      trigger: typeof lap.lapTrigger === "string" ? lap.lapTrigger : null,
      ...(intensity !== undefined ? { intensity } : {}),
      ...(wktStep !== undefined ? { wktStep } : {}),
    };
  });

  const device: Partial<ActivityTotals> = {};
  if (session) {
    const set = <K extends keyof ActivityTotals>(key: K, value: number | undefined) => {
      if (value !== undefined) device[key] = value;
    };
    set("durationS", num(session.totalTimerTime));
    set("elapsedS", num(session.totalElapsedTime));
    set("distanceM", num(session.totalDistance));
    set("avgHr", num(session.avgHeartRate));
    set("maxHr", num(session.maxHeartRate));
    set("avgPower", num(session.avgPower));
    set("avgCadence", cadence(session.avgRunningCadence ?? session.avgCadence, session.avgFractionalCadence, runLike));
    set("elevationGainM", num(session.totalAscent));
    set("elevationLossM", num(session.totalDescent));
  }

  if (samples.length === 0 && !session) throw new ActivityParseError("EMPTY");

  return {
    format: "fit",
    sport,
    title: workoutTitle(list("workoutMesgs")[0]?.wktName),
    rpe: fitRpe(session?.workoutRpe),
    startedAt: new Date(startMs).toISOString(),
    samples,
    laps,
    device,
  };
}
