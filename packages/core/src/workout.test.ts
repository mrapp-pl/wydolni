import { Decoder, Stream } from "@garmin/fitsdk";
import { describe, expect, it } from "vitest";
import { parseFit } from "./activity-fit";
import { ActivityParseError } from "./activity-model";
import { generateLevelPlan } from "./level-plan";
import { zonePace } from "./paces";
import { formatPlanPaces, parsePlanPaces } from "./plan-paces";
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

describe("days of a level-based plan (paces kept with the day)", () => {
  const paces = { THM: { fast: 256, slow: 256 }, L: { fast: 313, slow: 356 }, E: { fast: 313, slow: 356 } };
  const at = (over: Partial<Parameters<typeof workoutFromPlanDay>[0]>) =>
    workoutFromPlanDay({ unitCode: "D6", title: "", distanceKm: 20, t10k: null, hrZones: null, level: "B", target: "pace", paces, ...over })!.steps;
  const km = (steps: ReturnType<typeof at>): number =>
    steps.reduce((sum, s) => {
      if (s.kind === "repeat") return sum + s.count * km(s.steps);
      return sum + (s.duration.type === "distance" ? s.duration.meters / 1000 : 0);
    }, 0);

  it("a long run with race-pace parts has the parts from the title and the whole distance", () => {
    const steps = at({ title: "20 km, w tym 3×3 km", distanceKm: 20 });
    expect(km(steps)).toBeCloseTo(20);
    const repeat = steps.find((s) => s.kind === "repeat");
    expect(repeat).toMatchObject({ count: 3 });
    expect(repeat?.kind === "repeat" && repeat.steps[0]).toMatchObject({ duration: { type: "distance", meters: 3000 } });
  });

  it("a faster finish and an easy run keep the whole distance", () => {
    expect(km(at({ title: "24 km, ostatnie 4 km w tempie progowym", distanceKm: 24 }))).toBeCloseTo(24);
    expect(at({ unitCode: "E1", title: "8 km spokojnie", distanceKm: 8, paces: { E: paces.E } })).toHaveLength(1);
  });

  it("repetitions take the rest from the description", () => {
    const steps = at({ unitCode: "P3", title: "5×1 km", distanceKm: 9, paces: { Q: { fast: 250, slow: 255 }, E: paces.E }, description: "5×1 km, przerwa 1:30 truchtu" });
    const repeat = steps.find((s) => s.kind === "repeat");
    expect(repeat?.kind === "repeat" && repeat.steps[1]).toMatchObject({ duration: { type: "time", seconds: 90 } });
  });
});

describe("every day of generated level-based plans goes to the watch with its own numbers", () => {
  const km = (steps: Workout["steps"]): number =>
    steps.reduce((sum, s) => sum + (s.kind === "repeat" ? s.count * km(s.steps) : s.duration.type === "distance" ? s.duration.meters / 1000 : 0), 0);
  const repeats = (steps: Workout["steps"]) => steps.flatMap((s) => (s.kind === "repeat" ? [s.count] : []));

  it.each([
    { distanceKm: 21.0975, targetSeconds: 7200, baseWeeklyKm: 30, daysPerWeek: 4 as const },
    { distanceKm: 21.0975, targetSeconds: 4500, baseWeeklyKm: 85, daysPerWeek: 7 as const },
    { distanceKm: 10, targetSeconds: 3000, baseWeeklyKm: 35, daysPerWeek: 5 as const },
    { distanceKm: 5, targetSeconds: 975, baseWeeklyKm: 80, daysPerWeek: 6 as const },
  ])("$distanceKm km in $targetSeconds s", ({ distanceKm, ...over }) => {
    const plan = generateLevelPlan({ race: { date: "2027-03-07", distanceKm, name: "Start", priority: "A" }, today: "2026-11-27", ...over })!;
    const wrong: string[] = [];
    for (const d of plan.days) {
      if (d.kind === "race") continue;
      const w = workoutFromPlanDay({ unitCode: d.unit ?? null, title: d.title, description: d.description, distanceKm: d.distanceKm, paces: parsePlanPaces(formatPlanPaces(d.workKm, d.paces)), t10k: null, hrZones: null, level: "B", target: "pace" });
      if (!w || !isValidWorkout(w)) {
        wrong.push(`${d.unit} ${d.title}: no workout`);
        continue;
      }
      const reps = /(\d+)×/.exec(d.title)?.[1];
      if (reps && repeats(w.steps)[0] !== Number(reps)) wrong.push(`${d.unit} ${d.title}: ${repeats(w.steps)} repetitions`);
      // jogging between repetitions is measured in minutes, so it is missing from the km (at most 0.4 km each)
      const total = km(w.steps);
      if (total > d.distanceKm + 0.6 || total < d.distanceKm - 1 - Number(reps ?? 0) * 0.4) wrong.push(`${d.unit} ${d.title} (${d.distanceKm} km): ${total} km`);
    }
    expect(wrong).toEqual([]);
  });
});
