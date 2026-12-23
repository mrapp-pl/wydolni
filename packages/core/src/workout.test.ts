import { Decoder, Stream } from "@garmin/fitsdk";
import { describe, expect, it } from "vitest";
import { parseFit } from "./activity-fit";
import { ActivityParseError } from "./activity-model";
import { zonePace } from "./paces";
import { encodeWorkoutFit, workoutStepMesgs } from "./workout-fit";
import { PACE_TOLERANCE_S, isValidWorkout, parseRecoveryTime, workoutFromPlanDay, workoutStepCount, type Workout } from "./workout";
import { hrZonesFromHrmax } from "./zones";

const T10K = 240;
const base = { t10k: T10K, level: "C" as const, target: "pace" as const };

describe("workoutFromPlanDay", () => {
  it("P4 5×2 km: rozgrzewka, powtórzenie (odcinek ±3 s, trucht 300 m), schłodzenie", () => {
    const w = workoutFromPlanDay({ ...base, unitCode: "P4", title: "5×2 km", distanceKm: 15 })!;
    expect(w.name).toBe("P4 5×2 km");
    expect(w.steps).toHaveLength(3);
    expect(w.steps[0]).toMatchObject({ intensity: "warmup", duration: { type: "distance", meters: 2000 } });
    const rep = w.steps[1]!;
    expect(rep.kind).toBe("repeat");
    if (rep.kind !== "repeat") return;
    expect(rep.count).toBe(5);
    const q = zonePace(T10K, "Q");
    const mid = (q.fast + q.slow) / 2;
    expect(rep.steps[0]).toMatchObject({
      intensity: "active",
      duration: { type: "distance", meters: 2000 },
      target: { type: "pace", fastSecPerKm: Math.round(mid - PACE_TOLERANCE_S), slowSecPerKm: Math.round(mid + PACE_TOLERANCE_S) },
    });
    expect(rep.steps[1]).toMatchObject({ intensity: "recovery", duration: { type: "distance", meters: 300 } });
    expect(w.steps[2]).toMatchObject({ intensity: "cooldown" });
    expect(workoutStepCount(w)).toBe(5);
  });

  it("own description: no intervals from the catalogue next to different ones in words; one easy step stays", () => {
    expect(workoutFromPlanDay({ ...base, unitCode: "P4", title: "5×2 km", distanceKm: 15, ownText: true })).toBeNull();
    expect(workoutFromPlanDay({ ...base, unitCode: "E1", title: "8 km easy", distanceKm: 8, ownText: true })?.steps).toHaveLength(1);
    expect(workoutFromPlanDay({ ...base, unitCode: null, title: null, distanceKm: 0, ownText: true })).toBeNull();
  });

  it("S3 przerwa w miejscu na czas (3'), poziom A krótsza rozgrzewka", () => {
    const w = workoutFromPlanDay({ ...base, level: "A", unitCode: "S3", title: "3×2 km", distanceKm: 10 })!;
    const rep = w.steps[1]!;
    if (rep.kind !== "repeat") throw new Error("brak powtórzenia");
    expect(rep.count).toBe(3);
    expect(rep.steps[1]).toMatchObject({ intensity: "rest", duration: { type: "time", seconds: 180 } });
    expect(w.steps[0]).toMatchObject({ duration: { meters: 1500 } });
  });

  it("cel tętna ze stref (gdy wybrany i dostępny), inaczej tempo", () => {
    const hr = hrZonesFromHrmax(195);
    const w = workoutFromPlanDay({ ...base, target: "hr", hrZones: hr, unitCode: "V1", title: "5×1000 m", distanceKm: 12 })!;
    const rep = w.steps[1]!;
    if (rep.kind !== "repeat") throw new Error("brak powtórzenia");
    const zoneI = hr.find((z) => z.code === "I")!;
    expect(rep.steps[0]!.target).toEqual({ type: "hr", low: Math.round(zoneI.min!), high: Math.round(zoneI.max!) });
  });

  it("easy i długi: jeden krok z zakresem strefy; długi z wstawką THM w środku; rytmy", () => {
    const easy = workoutFromPlanDay({ ...base, unitCode: "E1", title: "10 km easy", distanceKm: 10 })!;
    const e = zonePace(T10K, "E");
    expect(easy.steps).toEqual([
      { kind: "step", intensity: "active", duration: { type: "distance", meters: 10000 }, target: { type: "pace", fastSecPerKm: Math.round(e.fast), slowSecPerKm: Math.round(e.slow) }, name: "10 km easy" },
    ]);
    const long = workoutFromPlanDay({ ...base, unitCode: "D5", title: "22 km, w tym 8 km w tempie półmaratonu", distanceKm: 22 })!;
    expect(long.steps.map((s) => (s.kind === "step" && s.duration.type === "distance" ? s.duration.meters : 0))).toEqual([7000, 8000, 7000]);
    const strides = workoutFromPlanDay({ ...base, unitCode: "E5", title: "8 km easy + 6×100 m rytmy", distanceKm: 8 })!;
    expect(strides.steps[1]).toMatchObject({ kind: "repeat", count: 6 });
  });

  it("bez T10K cel otwarty; dzień bez jednostki i bez km → null", () => {
    const w = workoutFromPlanDay({ ...base, t10k: null, unitCode: "P3", title: "8×1 km", distanceKm: 14 })!;
    const rep = w.steps[1]!;
    if (rep.kind !== "repeat") throw new Error("brak powtórzenia");
    expect(rep.steps[0]!.target).toEqual({ type: "open" });
    expect(workoutFromPlanDay({ ...base, unitCode: null, title: null, distanceKm: 0 })).toBeNull();
  });

  it("parseRecoveryTime", () => {
    expect(parseRecoveryTime('90" w miejscu')).toBe(90);
    expect(parseRecoveryTime("2' w miejscu")).toBe(120);
    expect(parseRecoveryTime("2–3'")).toBe(120);
    expect(parseRecoveryTime("2:30–3:00")).toBe(150);
    expect(parseRecoveryTime("zbieg truchtem")).toBeNull();
  });

  it("isValidWorkout odrzuca wartości spoza zakresu", () => {
    const ok = workoutFromPlanDay({ ...base, unitCode: "P4", title: "5×2 km", distanceKm: 15 })!;
    expect(isValidWorkout(ok)).toBe(true);
    const bad: Workout = { name: "x", steps: [{ kind: "step", intensity: "active", duration: { type: "distance", meters: -5 }, target: { type: "open" } }] };
    expect(isValidWorkout(bad)).toBe(false);
    const badHr: Workout = { name: "x", steps: [{ kind: "step", intensity: "active", duration: { type: "open" }, target: { type: "hr", low: 180, high: 150 } }] };
    expect(isValidWorkout(badHr)).toBe(false);
    expect(isValidWorkout({ name: "x", steps: [] })).toBe(false);
  });
});

describe("encodeWorkoutFit (serwer)", () => {
  function decode(bytes: Uint8Array) {
    const stream = Stream.fromByteArray(bytes);
    expect(Decoder.isFIT(stream)).toBe(true);
    const decoder = new Decoder(stream);
    expect(decoder.checkIntegrity()).toBe(true);
    return decoder.read({ convertTypesToStrings: true, expandSubFields: true, applyScaleAndOffset: true }).messages;
  }

  it("plik FIT workout dekoduje się z poprawnymi krokami (tempo)", () => {
    const w = workoutFromPlanDay({ ...base, unitCode: "P4", title: "5×2 km", distanceKm: 15 })!;
    const messages = decode(encodeWorkoutFit(w, { timeCreated: new Date("2026-11-02T10:00:00Z") }));
    expect(messages.fileIdMesgs?.[0]).toMatchObject({ type: "workout" });
    expect(messages.workoutMesgs?.[0]).toMatchObject({ wktName: "P4 5×2 km", sport: "running", numValidSteps: 5 });
    const steps = messages.workoutStepMesgs!;
    expect(steps).toHaveLength(5);
    expect(steps[0]).toMatchObject({ messageIndex: 0, durationType: "distance", durationDistance: 2000, intensity: "warmup", targetType: "open" });
    const q = zonePace(T10K, "Q");
    const mid = (q.fast + q.slow) / 2;
    expect(steps[1]).toMatchObject({ messageIndex: 1, durationType: "distance", durationDistance: 2000, intensity: "active", targetType: "speed", wktStepName: "2 km" });
    expect(steps[1]!.customTargetSpeedLow as number).toBeCloseTo(1000 / Math.round(mid + 3), 2);
    expect(steps[1]!.customTargetSpeedHigh as number).toBeCloseTo(1000 / Math.round(mid - 3), 2);
    expect(steps[2]).toMatchObject({ durationType: "distance", durationDistance: 300, intensity: "recovery" });
    expect(steps[3]).toMatchObject({ durationType: "repeatUntilStepsCmplt", durationStep: 1, repeatSteps: 5 });
    expect(steps[4]).toMatchObject({ durationType: "distance", durationDistance: 2000, intensity: "cooldown" });
  });

  it("cel tętna i czas przerwy", () => {
    const hr = hrZonesFromHrmax(190);
    const w = workoutFromPlanDay({ ...base, target: "hr", hrZones: hr, unitCode: "S1", title: "8×1 km", distanceKm: 14 })!;
    const steps = decode(encodeWorkoutFit(w, { timeCreated: new Date() })).workoutStepMesgs!;
    const zone = hr.find((z) => z.code === "T10K")!;
    expect(steps[1]).toMatchObject({ targetType: "heartRate", customTargetHeartRateLow: Math.round(zone.min!) + 100, customTargetHeartRateHigh: Math.round(zone.max!) + 100 });
    expect(steps[2]).toMatchObject({ durationType: "time", durationTime: 90, intensity: "rest" });
  });

  it("parser aktywności nie przyjmuje pliku treningu (to nie zapis biegu)", () => {
    const w = workoutFromPlanDay({ ...base, unitCode: "E1", title: "10 km easy", distanceKm: 10 })!;
    expect(() => parseFit(encodeWorkoutFit(w, { timeCreated: new Date() }))).toThrow(ActivityParseError);
    expect(workoutStepMesgs(w)).toHaveLength(1);
  });
});
