// Kodowanie treningu do pliku FIT workout (Garmin, COROS, Suunto, Wahoo czytają ten format).
// @garmin/fitsdk — WYŁĄCZNIE po stronie serwera (licencja FIT SDK pkt 2c: SDK nie może trafić do
// przeglądarki ani aplikacji). Import tylko z tras API; plik powstaje w pamięci i nie jest zapisywany.

import { Encoder, type FileIdMesg, type Types, type WorkoutMesg, type WorkoutStepMesg } from "@garmin/fitsdk";
import type { StepDuration, StepTarget, Workout, WorkoutStep } from "./workout";

/** Globalne numery komunikatów protokołu FIT (stałe specyfikacji). */
const MESG = { fileId: 0, workout: 26, workoutStep: 27 } as const;

interface StepMesg extends WorkoutStepMesg {
  messageIndex: number;
  durationType: Types.WktStepDuration;
  targetType: Types.WktStepTarget;
}

/** Tekst w pliku: bez znaków sterujących, krótko (zegarki obcinają nazwy). */
const clean = (text: string, max: number) => text.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);

function durationFields(d: StepDuration): Pick<StepMesg, "durationType" | "durationValue"> {
  // wartości surowe pola durationValue: dystans w cm, czas w ms
  if (d.type === "distance") return { durationType: "distance", durationValue: Math.round(d.meters * 100) };
  if (d.type === "time") return { durationType: "time", durationValue: Math.round(d.seconds * 1000) };
  return { durationType: "open" };
}

function targetFields(t: StepTarget): Pick<StepMesg, "targetType" | "targetValue" | "customTargetValueLow" | "customTargetValueHigh"> {
  if (t.type === "pace") {
    // prędkość w mm/s; „niski” = wolniejsze tempo
    return {
      targetType: "speed",
      targetValue: 0,
      customTargetValueLow: Math.round((1000 / t.slowSecPerKm) * 1000),
      customTargetValueHigh: Math.round((1000 / t.fastSecPerKm) * 1000),
    };
  }
  if (t.type === "hr") {
    // tętno: wartość + 100 = uderzenia/min (0–100 to % HRmax)
    return { targetType: "heartRate", targetValue: 0, customTargetValueLow: Math.round(t.low) + 100, customTargetValueHigh: Math.round(t.high) + 100 };
  }
  return { targetType: "open" };
}

function stepMesg(s: WorkoutStep, index: number): StepMesg {
  return {
    messageIndex: index,
    ...(s.name ? { wktStepName: clean(s.name, 32) } : {}),
    ...durationFields(s.duration),
    ...targetFields(s.target),
    intensity: s.intensity,
  };
}

/** Kroki w kolejności pliku: powtórzenie = jego kroki + krok „powtórz od kroku N, razy K”. */
export function workoutStepMesgs(workout: Workout): StepMesg[] {
  const out: StepMesg[] = [];
  for (const s of workout.steps) {
    if (s.kind === "step") {
      out.push(stepMesg(s, out.length));
      continue;
    }
    const from = out.length;
    for (const inner of s.steps) out.push(stepMesg(inner, out.length));
    out.push({ messageIndex: out.length, durationType: "repeatUntilStepsCmplt", durationValue: from, targetType: "open", targetValue: s.count });
  }
  return out;
}

/** Plik FIT (Uint8Array) z treningiem biegowym. */
export function encodeWorkoutFit(workout: Workout, options: { timeCreated: Date }): Uint8Array {
  const steps = workoutStepMesgs(workout);
  const encoder = new Encoder();
  const fileId: FileIdMesg = {
    mesgNum: MESG.fileId,
    type: "workout",
    manufacturer: "development",
    product: 0,
    timeCreated: options.timeCreated,
    serialNumber: 1,
  };
  const head: WorkoutMesg = {
    mesgNum: MESG.workout,
    wktName: clean(workout.name, 40),
    sport: "running",
    subSport: "generic",
    numValidSteps: steps.length,
  };
  encoder.writeMesg({ ...fileId, mesgNum: MESG.fileId });
  encoder.writeMesg({ ...head, mesgNum: MESG.workout });
  for (const mesg of steps) encoder.writeMesg({ ...mesg, mesgNum: MESG.workoutStep });
  return encoder.close();
}
