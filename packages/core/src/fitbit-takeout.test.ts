import { describe, expect, it } from "vitest";
import { classifyFitbitFile, fitbitDay, groupFitbitFiles, parseFitbitTakeout } from "./fitbit-takeout";
import { previewFitbitTexts } from "./health-import-preview";

const sleep = [
  { logId: 1, dateOfSleep: "2026-12-02", startTime: "2026-12-01T23:05:30.000", endTime: "2026-12-02T06:50:30.000", minutesAsleep: 421, timeInBed: 465, mainSleep: true },
  { logId: 2, dateOfSleep: "2026-12-02", startTime: "2026-12-02T14:00:00.000", endTime: "2026-12-02T14:40:00.000", minutesAsleep: 38, mainSleep: false },
  { logId: 3, dateOfSleep: "2026-12-03", minutesAsleep: 5, mainSleep: true },
  { logId: 4, endTime: "2026-12-04T07:00:00.000", minutesAsleep: 400, mainSleep: true },
];
const rhr = [
  { dateTime: "12/01/26 00:00:00", value: { date: "12/01/26", value: 52.3, error: 6.8 } },
  { dateTime: "12/02/26 00:00:00", value: { date: "12/02/26", value: 0, error: 0 } },
  { dateTime: "12/03/26 00:00:00", value: { date: "12/03/26", value: 200, error: 1 } },
  { dateTime: "bad", value: { value: 50 } },
];
const weight = [
  { logId: 10, date: "12/01/26", time: "07:32:10", weight: 160.2, bmi: 22.1, source: "Aria" },
  { logId: 11, date: "12/01/26", time: "20:00:00", weight: 161, bmi: 22.2 },
  { logId: 12, date: "12/02/26", time: "07:30:00", weight: 159.8 },
];

describe("classifyFitbitFile / fitbitDay", () => {
  it("knows the three Takeout file kinds by name, also inside a path", () => {
    expect(classifyFitbitFile("Takeout/Fitbit/Global Export Data/sleep-2026-12-01.json")).toBe("sleep");
    expect(classifyFitbitFile("resting_heart_rate-2026-11-01.json")).toBe("resting_hr");
    expect(classifyFitbitFile("weight-2026-11-01.json")).toBe("weight");
    expect(classifyFitbitFile("heart_rate-2026-11-01.json")).toBeNull();
    expect(classifyFitbitFile("sleep-2026-12-01.csv")).toBeNull();
  });
  it("reads ISO and US short dates, rejects impossible ones", () => {
    expect(fitbitDay("12/01/26 00:00:00")).toBe("2026-12-01");
    expect(fitbitDay("2/3/2027")).toBe("2027-02-03");
    expect(fitbitDay("2026-12-02T06:50:30.000")).toBe("2026-12-02");
    expect(fitbitDay("13/01/26")).toBeNull();
    expect(fitbitDay("02/30/26")).toBeNull();
    expect(fitbitDay(42)).toBeNull();
  });
});

describe("parseFitbitTakeout", () => {
  it("main sleep only, on the wake-up day, minutes asleep (not time in bed)", () => {
    const r = parseFitbitTakeout({ sleep });
    const nights = r.records.filter((x) => x.kind === "sleep");
    expect(nights.map((n) => n.id)).toEqual(["sleep:2026-12-02", "sleep:2026-12-04"]);
    const n = nights[0]!;
    expect(n.kind === "sleep" && (Date.parse(n.end) - Date.parse(n.start)) / 60_000).toBe(421);
    expect(r.skipped).toEqual([{ reason: "nap", field: "sleep_minutes" }, { reason: "out_of_range", field: "sleep_minutes" }]);
  });

  it("resting HR: rounds, skips Fitbit's 0 silently, flags implausible and undated values", () => {
    const r = parseFitbitTakeout({ restingHr: rhr });
    expect(r.records).toEqual([{ kind: "resting_hr", source: "fitbit_export", id: "resting_hr:2026-12-01", at: "2026-12-01T12:00:00.000Z", bpm: 52 }]);
    expect(r.skipped.map((s) => s.reason)).toEqual(["out_of_range", "missing_date"]);
  });

  it("weight in the account unit; the last weigh-in of a day wins", () => {
    const lb = parseFitbitTakeout({ weight }, "lb");
    expect(lb.records.map((x) => (x.kind === "weight" ? [x.id, x.value, x.unit] : null))).toEqual([
      ["weight:2026-12-01", 161, "lb"],
      ["weight:2026-12-02", 159.8, "lb"],
    ]);
    // the same numbers read as kg are still plausible, so the unit must come from the user
    expect(parseFitbitTakeout({ weight }, "kg").records).toHaveLength(2);
    expect(parseFitbitTakeout({ weight: [{ date: "12/01/26", weight: 800 }] }, "lb").skipped).toEqual([{ reason: "out_of_range", field: "weight_kg" }]);
  });

  it("bad shapes are skipped, never thrown", () => {
    expect(() => parseFitbitTakeout({ sleep: "x", restingHr: [null, 5], weight: { weight: "abc" } })).not.toThrow();
    const r = parseFitbitTakeout({ sleep: [null], restingHr: [7] });
    expect(r.records).toEqual([]);
    expect(r.skipped.map((s) => s.reason)).toEqual(["not_an_object", "not_an_object"]);
  });
});

describe("groupFitbitFiles / previewFitbitTexts", () => {
  it("groups by kind and names other files", () => {
    const { grouped, unrecognized } = groupFitbitFiles([
      { name: "sleep-2026-12-01.json", json: sleep.slice(0, 1) },
      { name: "sleep-2026-12-31.json", json: sleep.slice(3) },
      { name: "steps-2026-12-01.json", json: [] },
    ]);
    expect((grouped.sleep as unknown[]).length).toBe(2);
    expect(unrecognized).toEqual(["steps-2026-12-01.json"]);
  });

  it("builds one preview: days, fields, kg conversion, skipped reasons, unreadable files", () => {
    const p = previewFitbitTexts(
      [
        { name: "sleep-2026-12-01.json", text: JSON.stringify(sleep) },
        { name: "resting_heart_rate-2026-12-01.json", text: JSON.stringify(rhr) },
        { name: "weight-2026-12-01.json", text: JSON.stringify(weight) },
        { name: "weight-2027-01-01.json", text: "{not json" },
      ],
      [{ day: "2026-12-02", sleep_minutes: 400 }],
      "lb",
    );
    expect(p.unreadable).toEqual(["weight-2027-01-01.json"]);
    expect(p.preview.rows.map((r) => [r.day, r.sleep_minutes ?? null, r.resting_hr ?? null, r.weight_kg ?? null])).toEqual([
      ["2026-12-01", null, 52, 73],
      ["2026-12-02", 421, null, 72.5],
      ["2026-12-04", 400, null, null],
    ]);
    expect(p.preview.overwrites).toEqual([{ day: "2026-12-02", fields: ["sleep_minutes"] }]);
    expect(p.preview.skipped.nap).toBe(1);
    expect(p.preview.implausible).toEqual({ sleep_minutes: 1, resting_hr: 1 });
  });
});
