import { describe, expect, it } from "vitest";
import { dayRange } from "./local-day";
import { latestWeight, parseWeightSleep, parseWellnessDayInput, personalThresholds, recoveryForDay, sleepFieldText, toDailyReadings, weightTrend, type WellnessRow } from "./wellness";

const history = (end: string, n: number, row: Omit<WellnessRow, "day">): WellnessRow[] => dayRange(end, n).map((day) => ({ day, ...row }));

describe("toDailyReadings", () => {
  it("sen w godzinach, gotowość 1–10 → 0–100, null pomijany", () => {
    expect(toDailyReadings([{ day: "2026-11-02", sleep_minutes: 450, readiness: 7, resting_hr: null }])).toEqual([
      { date: "2026-11-02", sleepHours: 7.5, readiness: 70, rhr: undefined, hrv: undefined },
    ]);
  });
});

describe("personalThresholds", () => {
  it("średnia z historii bez dnia ocenianego", () => {
    const rows = [...history("2026-11-01", 10, { resting_hr: 44, hrv_ms: 80 }), { day: "2026-11-02", resting_hr: 60, hrv_ms: 20 }];
    expect(personalThresholds(rows, "2026-11-02")).toEqual({ rhrBaseline: 44, rhrMax: 49, hrvBaseline: 80, hrvMin: 68 });
  });

  it("za mało pomiarów = brak progu", () => {
    expect(personalThresholds(history("2026-11-01", 4, { resting_hr: 44 }), "2026-11-02")).toEqual({});
  });
});

describe("recoveryForDay", () => {
  const base = history("2026-11-01", 10, { resting_hr: 44, hrv_ms: 80, sleep_minutes: 450, readiness: 8 });

  it("bez wpisu z dnia → null", () => {
    expect(recoveryForDay(base, "2026-11-02")).toBeNull();
  });

  it("RHR powyżej bazowej linii i krótki sen 2 noce", () => {
    const rows = [
      ...base.slice(0, -1),
      { day: "2026-11-01", resting_hr: 44, hrv_ms: 80, sleep_minutes: 360, readiness: 8 },
      { day: "2026-11-02", resting_hr: 52, hrv_ms: 78, sleep_minutes: 350, readiness: 8 },
    ];
    const r = recoveryForDay(rows, "2026-11-02");
    expect(r?.flags.map((f) => f.code)).toEqual(["RHR_HIGH", "SLEEP_SHORT"]);
    expect(r?.suggestEasy).toBe(true);
  });

  it("gotowość 4/10 → flaga", () => {
    const rows = [...base, { day: "2026-11-02", readiness: 4 }];
    expect(recoveryForDay(rows, "2026-11-02")?.flags.map((f) => f.code)).toEqual(["READINESS_LOW"]);
  });
});

describe("weightTrend", () => {
  it("zmiana i średnia z 7 dni; spadek > 0,5 kg/tydz. = sygnał", () => {
    const rows: WellnessRow[] = [
      { day: "2026-10-20", weight_kg: 80 },
      { day: "2026-10-27", weight_kg: 72.4 },
      { day: "2026-10-30", weight_kg: 72.0 },
      { day: "2026-11-02", weight_kg: 71.4 },
    ];
    const t = weightTrend(rows, "2026-11-02");
    expect(t.points.map((p) => p.day)).toEqual(["2026-10-27", "2026-10-30", "2026-11-02"]);
    expect(t.changeKg).toBe(-1);
    expect(t.average).toBe(71.9);
    expect(t.lossTooFast).toBe(true);
  });

  it("krótki odstęp (woda) i pojedynczy pomiar bez sygnału", () => {
    expect(weightTrend([{ day: "2026-11-01", weight_kg: 72 }, { day: "2026-11-02", weight_kg: 71 }], "2026-11-02").lossTooFast).toBe(false);
    expect(weightTrend([{ day: "2026-11-02", weight_kg: 71 }], "2026-11-02")).toMatchObject({ changeKg: null, average: 71 });
    expect(weightTrend([], "2026-11-02").average).toBeNull();
  });

  it("latestWeight", () => {
    const rows = [{ day: "2026-10-30", weight_kg: 72 }, { day: "2026-11-05", weight_kg: 70 }, { day: "2026-11-01", weight_kg: null }];
    expect(latestWeight(rows, "2026-11-02")).toBe(72);
    expect(latestWeight(rows, "2026-10-01")).toBeNull();
  });
});

describe("parseWellnessDayInput", () => {
  it("parses filled fields, rounds whole numbers and keeps HRV to one decimal", () => {
    const r = parseWellnessDayInput({ resting_hr: "52", hrv_ms: "63,46", readiness: "7", steps: "8 421" });
    expect(r.errors).toEqual({});
    expect(r.values).toEqual({ resting_hr: 52, hrv_ms: 63.5, readiness: 7, steps: 8421 });
  });

  it("leaves empty fields out so they never overwrite a stored value", () => {
    const r = parseWellnessDayInput({ resting_hr: "", hrv_ms: "  ", steps: "100" });
    expect(r.values).toEqual({ steps: 100 });
    expect(r.errors).toEqual({});
  });

  it("reports range and number errors per field", () => {
    const r = parseWellnessDayInput({ resting_hr: "10", hrv_ms: "abc", readiness: "11", steps: "-5" });
    expect(r.errors).toEqual({ resting_hr: "range", hrv_ms: "number", readiness: "range", steps: "number" });
    expect(r.values).toEqual({});
  });

  it("accepts the range edges", () => {
    const r = parseWellnessDayInput({ resting_hr: "20", hrv_ms: "500", readiness: "1", steps: "0" });
    expect(r.errors).toEqual({});
    expect(r.values.steps).toBe(0);
  });
});

describe("parseWeightSleep", () => {
  const empty = { weight: "", sleep: "" };
  it("reads weight with a comma and sleep in any of the usual forms", () => {
    expect(parseWeightSleep({ weight: "71,45", sleep: "7:30" }, empty)).toEqual({ values: { weight_kg: 71.45, sleep_minutes: 450 }, errors: {} });
    expect(parseWeightSleep({ weight: "", sleep: "7,5" }, empty)).toEqual({ values: { sleep_minutes: 450 }, errors: {} });
  });
  it("saves only what was changed, and an emptied field clears its value", () => {
    const initial = { weight: "70,5", sleep: "7:11" };
    expect(parseWeightSleep(initial, initial).values).toEqual({});
    expect(parseWeightSleep({ weight: "70,8", sleep: "7:11" }, initial).values).toEqual({ weight_kg: 70.8 });
    expect(parseWeightSleep({ weight: "70,5", sleep: " " }, initial).values).toEqual({ sleep_minutes: null });
  });
  it("reports text, out-of-range weight and impossible sleep without a value to save", () => {
    expect(parseWeightSleep({ weight: "abc", sleep: "25" }, empty)).toEqual({ values: {}, errors: { weight: "number", sleep: "number" } });
    expect(parseWeightSleep({ weight: "20", sleep: "" }, empty)).toEqual({ values: {}, errors: { weight: "range" } });
  });
  it("the field text of stored sleep is exact", () => {
    expect([sleepFieldText(431), sleepFieldText(425), sleepFieldText(0), sleepFieldText(null)]).toEqual(["7:11", "7:05", "0:00", ""]);
    expect(parseWeightSleep({ weight: "", sleep: sleepFieldText(431) }, empty).values).toEqual({ sleep_minutes: 431 });
  });
});
