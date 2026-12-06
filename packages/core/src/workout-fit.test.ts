import { Decoder, Stream } from "@garmin/fitsdk";
import { describe, expect, it } from "vitest";
import { encodeWorkoutFit, workoutStepMesgs } from "./workout-fit";
import type { Workout } from "./workout";

const WORKOUT: Workout = {
  name: "Interwały",
  steps: [
    { kind: "step", intensity: "warmup", duration: { type: "time", seconds: 600 }, target: { type: "open" }, name: "Rozgrzewka" },
    {
      kind: "repeat",
      count: 5,
      steps: [
        { kind: "step", intensity: "active", duration: { type: "distance", meters: 1000 }, target: { type: "pace", fastSecPerKm: 237, slowSecPerKm: 243 } },
        { kind: "step", intensity: "recovery", duration: { type: "open" }, target: { type: "hr", low: 120, high: 140 } },
      ],
    },
  ],
};

describe("workoutStepMesgs", () => {
  const mesgs = workoutStepMesgs(WORKOUT);

  it("rozwija powtórzenie do kroków i kroku „powtórz”", () => {
    expect(mesgs).toHaveLength(4);
    expect(mesgs.map((m) => m.messageIndex)).toEqual([0, 1, 2, 3]);
    expect(mesgs[3]).toMatchObject({ durationType: "repeatUntilStepsCmplt", durationValue: 1, targetValue: 5 });
  });

  it("koduje czas w ms, a dystans w cm", () => {
    expect(mesgs[0]).toMatchObject({ durationType: "time", durationValue: 600_000, wktStepName: "Rozgrzewka" });
    expect(mesgs[1]).toMatchObject({ durationType: "distance", durationValue: 100_000 });
    expect(mesgs[2]?.durationType).toBe("open");
  });

  it("koduje cel tempa jako prędkość w mm/s (niski = wolniejsze tempo)", () => {
    const m = mesgs[1];
    expect(m?.targetType).toBe("speed");
    expect(m?.customTargetValueLow).toBe(Math.round((1000 / 243) * 1000));
    expect(m?.customTargetValueHigh).toBe(Math.round((1000 / 237) * 1000));
    expect((m?.customTargetValueLow as number) < (m?.customTargetValueHigh as number)).toBe(true);
  });

  it("koduje cel tętna z przesunięciem +100", () => {
    expect(mesgs[2]).toMatchObject({ targetType: "heartRate", customTargetValueLow: 220, customTargetValueHigh: 240 });
  });

  it("nie dodaje nazwy kroku, gdy jej brak", () => {
    expect(mesgs[1]).not.toHaveProperty("wktStepName");
  });

  it("czyści znaki sterujące i obcina nazwę do 32 znaków", () => {
    const [m] = workoutStepMesgs({
      name: "x",
      steps: [{ kind: "step", intensity: "active", duration: { type: "open" }, target: { type: "open" }, name: `a\nb${"z".repeat(50)}` }],
    });
    expect(m?.wktStepName).toHaveLength(32);
    expect(m?.wktStepName?.startsWith("a b")).toBe(true);
  });
});

describe("encodeWorkoutFit", () => {
  it("zwraca poprawny plik FIT (nagłówek 14 B i sygnatura „.FIT”)", () => {
    const bytes = encodeWorkoutFit(WORKOUT, { timeCreated: new Date("2026-01-01T00:00:00Z") });
    expect(bytes.length).toBeGreaterThan(14);
    expect(bytes[0]).toBe(14);
    expect(String.fromCharCode(...bytes.slice(8, 12))).toBe(".FIT");
  });

  it("jest deterministyczny dla tych samych danych", () => {
    const opts = { timeCreated: new Date("2026-01-01T00:00:00Z") };
    expect(encodeWorkoutFit(WORKOUT, opts)).toEqual(encodeWorkoutFit(WORKOUT, opts));
  });

  it("round-trip: dekoder FIT odczytuje tę samą liczbę kroków, nazwę i typ pliku", () => {
    const bytes = encodeWorkoutFit(WORKOUT, { timeCreated: new Date("2026-01-01T00:00:00Z") });
    const decoder = new Decoder(Stream.fromByteArray(Array.from(bytes)));
    expect(decoder.isFIT()).toBe(true);
    expect(decoder.checkIntegrity()).toBe(true);
    const { messages, errors } = decoder.read();
    expect(errors).toEqual([]);
    expect(messages.fileIdMesgs?.[0]?.type).toBe("workout");
    expect(messages.workoutMesgs?.[0]?.wktName).toBe("Interwały");
    expect(messages.workoutMesgs?.[0]?.sport).toBe("running");
    expect(messages.workoutStepMesgs).toHaveLength(workoutStepMesgs(WORKOUT).length);
    expect(messages.workoutMesgs?.[0]?.numValidSteps).toBe(messages.workoutStepMesgs?.length);
  });
});
