import { describe, expect, it } from "vitest";
import { parseGarminWellnessExport } from "./garmin-wellness";
import { mapHealthRecords } from "./health-import";
import { classifyGarminFile, previewGarminWellness } from "./health-import-preview";

const night = (over: Record<string, unknown> = {}) => ({
  calendarDate: "2026-12-02",
  sleepStartTimestampGMT: "2026-12-01T22:00:00.0",
  sleepEndTimestampGMT: "2026-12-02T06:00:00.0",
  deepSleepSeconds: 5400,
  lightSleepSeconds: 14400,
  remSleepSeconds: 5400,
  awakeSleepSeconds: 3600,
  ...over,
});

describe("parseGarminWellnessExport", () => {
  it("zwykła noc: liczy sen bez czuwania, dzień = dzień przebudzenia (Warszawa)", () => {
    const r = parseGarminWellnessExport({ sleep: [night()] });
    expect(r.skipped).toEqual([]);
    expect(r.records).toHaveLength(1);
    const m = mapHealthRecords(r.records);
    expect(m.rejected).toEqual([]);
    expect(m.wellness).toEqual([{ day: "2026-12-02", source: "garmin_export", sleep_minutes: 420 }]);
  });

  it("bez rozbicia na fazy używa całego okna; plik jako obiekt z tablicą", () => {
    const r = parseGarminWellnessExport({ sleep: { items: [night({ deepSleepSeconds: undefined, lightSleepSeconds: undefined, remSleepSeconds: undefined })] } });
    const m = mapHealthRecords(r.records);
    expect(m.wellness[0]?.sleep_minutes).toBe(480);
  });

  it("drzemka z napList jest osobnym rekordem, zbyt krótka jest pomijana", () => {
    const r = parseGarminWellnessExport({
      sleep: [night({ napList: [
        { napStartTimestampGMT: "2026-12-02T12:00:00.0", napEndTimestampGMT: "2026-12-02T12:40:00.0" },
        { napStartTimestampGMT: "2026-12-02T15:00:00.0", napEndTimestampGMT: "2026-12-02T15:05:00.0" },
      ] })],
    });
    expect(r.records.filter((x) => x.kind === "sleep")).toHaveLength(2);
    expect(r.skipped).toEqual([{ file: "sleep", reason: "out_of_range" }]);
    expect(mapHealthRecords(r.records).wellness[0]?.sleep_minutes).toBe(420 + 40);
  });

  it("znaczniki z przesunięciem i epoch są poprawnie przeliczane", () => {
    const a = parseGarminWellnessExport({ sleep: [night({ sleepStartTimestampGMT: "2026-12-01T23:00:00+01:00", sleepEndTimestampGMT: "2026-12-02T07:00:00+01:00", deepSleepSeconds: undefined, lightSleepSeconds: undefined, remSleepSeconds: undefined })] });
    expect(a.records[0]).toMatchObject({ start: "2026-12-01T22:00:00.000Z", end: "2026-12-02T06:00:00.000Z" });
    const b = parseGarminWellnessExport({ sleep: [night({ sleepStartTimestampGMT: Date.parse("2026-12-01T22:00:00Z"), sleepEndTimestampGMT: Date.parse("2026-12-02T06:00:00Z") / 1000, deepSleepSeconds: undefined, lightSleepSeconds: undefined, remSleepSeconds: undefined })] });
    expect(b.records[0]).toMatchObject({ start: "2026-12-01T22:00:00.000Z", end: "2026-12-02T06:00:00.000Z" });
  });

  it("tętno spoczynkowe z podsumowań; dzień bez pomiaru nie jest błędem; poza zakresem pomijane", () => {
    const r = parseGarminWellnessExport({
      summaries: [
        { calendarDate: "2026-12-01", restingHeartRate: 51 },
        { calendarDate: "2026-12-02", restingHeartRate: null },
        { calendarDate: "2026-12-03", restingHeartRate: 5 },
        { calendarDate: "2026-12-04", restingHeartRate: 200 },
        { restingHeartRate: 55 },
        "śmieci",
      ],
    });
    expect(r.records).toHaveLength(1);
    expect(r.skipped.map((s) => s.reason)).toEqual(["out_of_range", "out_of_range", "missing_date", "not_an_object"]);
    expect(mapHealthRecords(r.records).wellness).toEqual([{ day: "2026-12-01", source: "garmin_export", resting_hr: 51 }]);
  });

  it("HRV z metrics, z hrvSummary i z płaskiego pola; brak HRV pomijany po cichu", () => {
    const r = parseGarminWellnessExport({
      hrv: [
        { calendarDate: "2026-12-01", metrics: [{ type: "RESTING_HEART_RATE", value: 50 }, { type: "HRV", value: 62 }] },
        { calendarDate: "2026-12-02", hrvSummary: { lastNightAvg: 48.4 } },
        { calendarDate: "2026-12-03", lastNightAvg: "55" },
        { calendarDate: "2026-12-04", metrics: [] },
        { calendarDate: "2026-12-05", lastNightAvg: 900 },
      ],
    });
    expect(r.records.map((x) => (x.kind === "hrv" ? x.ms : null))).toEqual([62, 48.4, 55]);
    expect(r.skipped).toEqual([{ file: "hrv", reason: "out_of_range" }]);
  });

  it("zduplikowane dni i noce są pomijane z powodem", () => {
    const r = parseGarminWellnessExport({
      sleep: [night(), night()],
      summaries: [{ calendarDate: "2026-12-01", restingHeartRate: 51 }, { calendarDate: "2026-12-01", restingHeartRate: 52 }],
      hrv: [{ calendarDate: "2026-12-01", lastNightAvg: 50 }, { calendarDate: "2026-12-01", lastNightAvg: 51 }],
    });
    expect(r.records).toHaveLength(3);
    expect(r.skipped.map((s) => s.reason)).toEqual(["duplicate", "duplicate", "duplicate"]);
  });

  it("zły czas i zakres snu", () => {
    const r = parseGarminWellnessExport({
      sleep: [night({ sleepStartTimestampGMT: "wczoraj" }), night({ sleepEndTimestampGMT: "2026-12-01T21:00:00.0" }), night({ sleepEndTimestampGMT: "2026-12-04T06:00:00.0", deepSleepSeconds: undefined, lightSleepSeconds: undefined, remSleepSeconds: undefined })],
    });
    expect(r.records).toEqual([]);
    expect(r.skipped.map((s) => s.reason)).toEqual(["missing_time", "bad_range", "out_of_range"]);
  });

  it("puste i dziwne wejście nie rzuca", () => {
    expect(parseGarminWellnessExport({})).toEqual({ records: [], skipped: [] });
    expect(parseGarminWellnessExport({ sleep: 5, summaries: "x", hrv: null }).records).toEqual([]);
  });

  it("mapHealthRecords akceptuje źródło garmin_export, odrzuca nieznane i Stravę jak dotąd", () => {
    const r = parseGarminWellnessExport({ summaries: [{ calendarDate: "2026-12-01", restingHeartRate: 51 }] });
    expect(mapHealthRecords(r.records).rejected).toEqual([]);
    const rec = r.records[0]!;
    expect(mapHealthRecords([{ ...rec, source: "garmin_api" }]).rejected[0]?.reason).toBe("unknown_source");
    expect(mapHealthRecords([{ ...rec, source: "strava_garmin_export" }]).rejected[0]?.reason).toBe("strava_not_allowed");
  });
});

describe("biometrics: weight (#2189)", () => {
  const bio = [
    { metaData: { calendarDate: "2026-12-01T00:00:00.0" }, weight: 72400.0, height: 180 },
    { metaData: { calendarDate: "2026-12-01T00:00:00.0" }, weight: 72100.0 }, // later weigh-in the same day wins
    { calendarDate: "2026-12-02", weightKg: 71.9 },
    { metaData: { timestampGMT: "2026-12-03T23:30:00.0" }, weight: 71500 }, // 00:30 on 4 Dec in Warsaw
    { metaData: { calendarDate: "2026-12-05" }, height: 180 }, // no weight: not an error
    { weight: 70000 }, // no date
    "x",
  ];

  it("reads grams or kg, the Warsaw day from a timestamp, last weigh-in of a day wins", () => {
    const r = parseGarminWellnessExport({ biometrics: bio });
    const weights = r.records.filter((x) => x.kind === "weight").map((x) => (x.kind === "weight" ? [x.id, x.value, x.unit] : null));
    expect(weights).toEqual([
      ["weight:2026-12-01", 72100, "g"],
      ["weight:2026-12-02", 71.9, "kg"],
      ["weight:2026-12-04", 71500, "g"],
    ]);
    expect(r.skipped.map((s) => `${s.file}:${s.reason}`)).toEqual(["biometrics:duplicate", "biometrics:missing_date", "biometrics:not_an_object"]);
  });

  it("goes through the preview with the weight field and the file is recognised by name", () => {
    expect(classifyGarminFile("DI_CONNECT/DI-Connect-Wellness/123_userBioMetrics.json")).toBe("biometrics");
    const p = previewGarminWellness({ biometrics: bio }, [{ day: "2026-12-02", weight_kg: 72.5 }]);
    expect(p.rows.map((x) => [x.day, x.weight_kg])).toEqual([["2026-12-01", 72.1], ["2026-12-02", 71.9], ["2026-12-04", 71.5]]);
    expect(p.fieldCounts.weight_kg).toBe(3);
    expect(p.overwrites).toEqual([{ day: "2026-12-02", fields: ["weight_kg"] }]);
  });

  it("existing files are unaffected when there is no biometrics file", () => {
    expect(parseGarminWellnessExport({}).records).toEqual([]);
  });
});
