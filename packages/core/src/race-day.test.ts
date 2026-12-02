import { describe, expect, it } from "vitest";
import { clockAt, normalizeClockTime, parseClockTime, raceDayPlan } from "./race-day";

const at = (plan: NonNullable<ReturnType<typeof raceDayPlan>>, kind: string) => plan.find((i) => i.kind === kind);

describe("godziny", () => {
  it("parseClockTime i clockAt z przejściem przez północ", () => {
    expect(parseClockTime("9:05")).toBe(545);
    expect(parseClockTime("24:00")).toBeNull();
    expect(parseClockTime("9:5")).toBeNull();
    expect(clockAt(-330)).toEqual({ time: "18:30", dayOffset: -1 });
    expect(clockAt(1500)).toEqual({ time: "01:00", dayOffset: 1 });
    expect(clockAt(545)).toEqual({ time: "09:05", dayOffset: 0 });
  });
});

describe("raceDayPlan", () => {
  it("półmaraton o 10:00: śniadanie 3 h przed, kawa 2,5 h, izotonik −45 min, rozgrzewka 15 min", () => {
    const plan = raceDayPlan({ startTime: "10:00", distanceKm: 21.0975, expectedS: 5400, weightKg: 70, coffeeCaffeineMg: 180 })!;
    expect(at(plan, "dinner")).toMatchObject({ time: "18:30", dayOffset: -1 });
    expect(at(plan, "wake")).toMatchObject({ time: "06:30" });
    expect(at(plan, "breakfast")).toMatchObject({ time: "07:00", carbsG: { min: 105, max: 175 } });
    expect(at(plan, "coffee")).toMatchObject({ time: "07:30", caffeineMg: 180 });
    expect(at(plan, "fluids")).toMatchObject({ time: "08:00", fluidsMl: { min: 400, max: 500 } });
    expect(at(plan, "cutoff")).toMatchObject({ time: "08:30" });
    expect(at(plan, "preFuel")).toMatchObject({ time: "09:15", carbsG: { min: 20, max: 25 } });
    expect(at(plan, "warmup")).toMatchObject({ time: "09:30", durationMin: 15 });
    expect(at(plan, "corral")).toMatchObject({ time: "09:45" });
    expect(plan.at(-1)).toMatchObject({ kind: "start", time: "10:00", offsetMin: 0 });
    // posortowane po czasie
    expect(plan.map((i) => i.offsetMin)).toEqual([...plan.map((i) => i.offsetMin)].sort((a, b) => a - b));
  });

  it("10 km bez masy ciała: śniadanie 75–110 g, bez izotonika przed startem, bez kawy", () => {
    const plan = raceDayPlan({ startTime: "11:00", distanceKm: 10, expectedS: 2400 })!;
    expect(at(plan, "breakfast")).toMatchObject({ time: "08:00", carbsG: { min: 75, max: 110 } });
    expect(at(plan, "preFuel")).toBeUndefined();
    expect(at(plan, "coffee")).toBeUndefined();
    expect(at(plan, "warmup")).toMatchObject({ time: "10:25", durationMin: 20 });
  });

  it("wczesny start 7:00: śniadanie lżejsze 2 h przed (nie pobudka o 3:30)", () => {
    const plan = raceDayPlan({ startTime: "07:00", distanceKm: 5, weightKg: 60 })!;
    expect(at(plan, "breakfast")).toMatchObject({ time: "05:00", light: true });
    expect(at(plan, "wake")!.time).toBe("04:30");
  });

  it("start wieczorny 20:00: posiłki co 3,5 h, ostatni większy 4 h przed, przekąska, bez kolacji dzień przed", () => {
    const plan = raceDayPlan({ startTime: "20:00", distanceKm: 21.0975, expectedS: 6000, weightKg: 80 })!;
    expect(at(plan, "dinner")).toBeUndefined();
    const meals = plan.filter((i) => i.kind === "breakfast" || i.kind === "meal").map((i) => i.time);
    expect(meals).toEqual(["09:00", "12:30", "16:00"]);
    expect(at(plan, "wake")!.time).toBe("08:30");
    expect(at(plan, "snack")).toMatchObject({ time: "17:30", light: true });
    expect(plan.filter((i) => i.carbsG && (i.kind === "meal" || i.kind === "breakfast")).at(-1)!.time).toBe("16:00");
  });

  it("niepoprawna godzina lub dystans → null", () => {
    expect(raceDayPlan({ startTime: "25:00", distanceKm: 10 })).toBeNull();
    expect(raceDayPlan({ startTime: "10:00", distanceKm: 0 })).toBeNull();
  });
});

describe("normalizeClockTime", () => {
  it("pads the hour and keeps valid times unchanged", () => {
    expect(normalizeClockTime("9:00")).toBe("09:00");
    expect(normalizeClockTime(" 09:05 ")).toBe("09:05");
    expect(normalizeClockTime("0:00")).toBe("00:00");
    expect(normalizeClockTime("23:59")).toBe("23:59");
  });
  it("rejects invalid input", () => {
    for (const bad of ["", "24:00", "9:60", "9", "9:5", "abc", "100:00", "9:00:00"]) {
      expect(normalizeClockTime(bad), bad).toBeNull();
    }
  });
});
