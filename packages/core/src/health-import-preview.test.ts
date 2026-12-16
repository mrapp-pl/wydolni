import { describe, expect, it } from "vitest";
import { createAppleHealthParser } from "./apple-health-parser";
import { buildHealthImportPreview, classifyGarminFile, groupGarminFiles, previewAppleHealth, previewGarminTexts, previewGarminWellness, wellnessValuesFromRow } from "./health-import-preview";

const summaries = [
  { calendarDate: "2026-12-01", restingHeartRate: 50 },
  { calendarDate: "2026-12-02", restingHeartRate: 52 },
  { calendarDate: "2026-12-03", restingHeartRate: 400 },
  { calendarDate: "2026-12-02", restingHeartRate: 53 },
  { restingHeartRate: 50 },
];
const hrv = [{ calendarDate: "2026-12-02", hrvSummary: { lastNightAvg: 61 } }];

describe("classifyGarminFile", () => {
  it("recognises wellness files by name, also inside an archive path", () => {
    expect(classifyGarminFile("DI_CONNECT/DI-Connect-Wellness/2026-01-01_sleepData.json")).toBe("sleep");
    expect(classifyGarminFile("UDSFile_2026-01-01_2026-04-01.json")).toBe("summaries");
    expect(classifyGarminFile("2026_healthStatusData.json")).toBe("hrv");
    expect(classifyGarminFile("notes.json")).toBeNull();
    expect(classifyGarminFile("sleepData.csv")).toBeNull();
  });
  it("groups contents and lists unrecognised files", () => {
    const { grouped, unrecognized } = groupGarminFiles([
      { name: "a_sleepData.json", json: [{ x: 1 }] },
      { name: "b_sleepData.json", json: [{ y: 2 }] },
      { name: "readme.json", json: {} },
    ]);
    expect(grouped.sleep).toEqual([{ x: 1 }, { y: 2 }]);
    expect(grouped.hrv).toBeUndefined();
    expect(unrecognized).toEqual(["readme.json"]);
  });
});

describe("previewGarminWellness", () => {
  const existing = [
    { day: "2026-12-01", resting_hr: 50 },
    { day: "2026-12-02", resting_hr: 48, steps: 9000 },
  ];
  const p = previewGarminWellness({ summaries, hrv }, existing);

  it("counts days, range and fields", () => {
    expect(p.days).toBe(2);
    expect(p.from).toBe("2026-12-01");
    expect(p.to).toBe("2026-12-02");
    expect(p.fieldCounts).toMatchObject({ resting_hr: 2, hrv_ms: 1, sleep_minutes: 0 });
    expect(p.newDays).toBe(0);
  });
  it("reports skipped rows with reasons", () => {
    expect(p.skipped).toMatchObject({ out_of_range: 1, missing_date: 1, duplicate: 1 });
    expect(p.skippedTotal).toBe(3);
  });
  it("flags only differing existing values as overwrites", () => {
    expect(p.overwrites).toEqual([{ day: "2026-12-02", fields: ["resting_hr"] }]);
  });
  it("is empty and harmless for no usable data", () => {
    const e = buildHealthImportPreview([], [], []);
    expect(e).toMatchObject({ days: 0, from: null, to: null, skippedTotal: 0, overwrites: [] });
  });
});

describe("health import preview edge cases", () => {
  it("classifies Windows paths and upper-case names", () => {
    expect(classifyGarminFile("DI_CONNECT\\DI-Connect-Wellness\\2026_SLEEPDATA.JSON")).toBe("sleep");
    expect(classifyGarminFile("UDSFile_x.JSON")).toBe("summaries");
  });
  it("counts new days and never flags an empty existing value as an overwrite", () => {
    const p = previewGarminWellness({ summaries: [{ calendarDate: "2026-12-05", restingHeartRate: 55 }, { calendarDate: "2026-12-04", restingHeartRate: 54 }] }, [{ day: "2026-12-04", steps: 8000 }]);
    expect(p.rows.map((r) => r.day)).toEqual(["2026-12-04", "2026-12-05"]);
    expect(p.newDays).toBe(1);
    expect(p.overwrites).toEqual([]);
  });
});

describe("implausible values per metric", () => {
  const T = "2026-12-01T07:00:00+01:00";
  const rec = (id: string, kind: "resting_hr" | "hrv" | "weight", v: number) =>
    kind === "resting_hr" ? ({ kind, source: "apple_health", id, at: T, bpm: v } as const)
    : kind === "hrv" ? ({ kind, source: "apple_health", id, at: T, ms: v } as const)
    : ({ kind, source: "apple_health", id, at: T, value: v, unit: "kg" } as const);

  it("accepts boundary values and rejects just outside, counted per metric", () => {
    const ok = [rec("a", "resting_hr", 25), rec("b", "resting_hr", 130), rec("c", "hrv", 5), rec("d", "hrv", 300), rec("e", "weight", 20), rec("f", "weight", 300)];
    const p0 = buildHealthImportPreview(ok, [], []);
    expect(p0.skippedTotal).toBe(0);
    expect(p0.implausible).toEqual({});
    const bad = [rec("g", "resting_hr", 24), rec("h", "resting_hr", 131), rec("i", "hrv", 4), rec("j", "hrv", 301), rec("k", "weight", 7), rec("l", "weight", 301)];
    const p1 = buildHealthImportPreview(bad, [], []);
    expect(p1.days).toBe(0);
    expect(p1.implausible).toEqual({ resting_hr: 2, hrv_ms: 2, weight_kg: 2 });
    expect(p1.skipped.out_of_range).toBe(6);
  });
  it("covers sleep duration and steps", () => {
    const sleep = (id: string, minutes: number) => ({ kind: "sleep" as const, source: "health_connect", id, start: "2026-12-01T00:00:00Z", end: new Date(Date.parse("2026-12-01T00:00:00Z") + minutes * 60_000).toISOString() });
    const steps = (id: string, count: number) => ({ kind: "steps" as const, source: "health_connect", id, start: "2026-12-01T08:00:00Z", end: "2026-12-01T09:00:00Z", count });
    const p = buildHealthImportPreview([sleep("s1", 19), sleep("s2", 20), sleep("s3", 1200), sleep("s4", 1201), steps("t1", 100_000), steps("t2", 100_001)], [], []);
    expect(p.implausible).toEqual({ sleep_minutes: 2, steps: 1 });
    expect(p.fieldCounts).toMatchObject({ sleep_minutes: 1, steps: 1 });
  });
  it("counts implausible Garmin rows by file", () => {
    const p = previewGarminWellness({ summaries, hrv: [{ calendarDate: "2026-12-02", hrvSummary: { lastNightAvg: 400 } }] }, []);
    expect(p.implausible).toEqual({ resting_hr: 1, hrv_ms: 1 });
  });
});

describe("previewAppleHealth", () => {
  const xml = [
    '<HealthData>',
    '<Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Watch" unit="count/min" startDate="2026-12-01 07:00:00 +0100" endDate="2026-12-01 07:00:00 +0100" value="52"/>',
    '<Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Watch" unit="count/min" startDate="2026-12-02 07:00:00 +0100" endDate="2026-12-02 07:00:00 +0100" value="55"/>',
    '<Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Scale" unit="kg" startDate="2026-12-02 08:00:00 +0100" endDate="2026-12-02 08:00:00 +0100" value="70.5"/>',
    '<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Strava" unit="count" startDate="2026-12-02 09:00:00 +0100" endDate="2026-12-02 09:10:00 +0100" value="900"/>',
    '<Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Scale" unit="stone" startDate="2026-12-03 08:00:00 +0100" endDate="2026-12-03 08:00:00 +0100" value="11"/>',
    '</HealthData>',
  ].join("\n");

  it("reports days, overwrites and skip reasons, parsing in small chunks", () => {
    const parser = createAppleHealthParser();
    for (let i = 0; i < xml.length; i += 37) parser.push(xml.slice(i, i + 37));
    const p = previewAppleHealth(parser.finish(), [{ day: "2026-12-02", resting_hr: 50 }]);
    expect(p.days).toBe(2);
    expect(p.from).toBe("2026-12-01");
    expect(p.to).toBe("2026-12-02");
    expect(p.newDays).toBe(1);
    expect(p.overwrites).toEqual([{ day: "2026-12-02", fields: ["resting_hr"] }]);
    expect(p.fieldCounts.weight_kg).toBe(1);
    expect(p.skipped).toEqual({ strava_not_allowed: 1, bad_unit: 1 });
    expect(p.skippedTotal).toBe(2);
  });

  it("counts skips that did not fit the parser's list", () => {
    const p = previewAppleHealth({ records: [], skipped: [{ type: "StepCount", reason: "bad_unit" }], skippedOverflow: 4 }, []);
    expect(p.skippedTotal).toBe(5);
    expect(p.days).toBe(0);
  });
});

describe("previewGarminTexts / wellnessValuesFromRow", () => {
  it("names corrupt and unrecognised files and still previews the rest", () => {
    const r = previewGarminTexts(
      [
        { name: "UDSFile_1.json", text: JSON.stringify(summaries) },
        { name: "broken_sleepData.json", text: "{ nope" },
        { name: "notes.json", text: "{}" },
      ],
      [],
    );
    expect(r.unreadable).toEqual(["broken_sleepData.json"]);
    expect(r.unrecognized).toEqual(["notes.json"]);
    expect(r.preview.days).toBe(2);
    expect(wellnessValuesFromRow(r.preview.rows[0]!)).toEqual({ resting_hr: 50 });
  });
});

describe("Garmin biometrics: weight (#2189)", () => {
  it("classifies *_userBioMetrics.json", () => {
    expect(classifyGarminFile("DI_CONNECT/DI-Connect-Wellness/123_userBioMetrics.json")).toBe("biometrics");
    expect(groupGarminFiles([{ name: "a_userBioMetrics.json", json: [{ weight: 80000 }] }]).grouped.biometrics).toEqual([{ weight: 80000 }]);
  });

  it("weight days appear in the preview: grams, kg, nested shape; entries without weight are not errors", () => {
    const biometrics = [
      { weight: 81500, calendarDate: "2026-12-01" },
      { weight: { weight: 81200, timestampGMT: "2026-12-02T06:30:00.0" } },
      { weightKg: 80.9, metaData: { calendarDate: "2026-12-03T00:00:00.0" } },
      { height: 180, calendarDate: "2026-12-03" },
    ];
    const p = previewGarminWellness({ biometrics }, []);
    expect(p.fieldCounts.weight_kg).toBe(3);
    expect(p.rows.map((r) => [r.day, r.weight_kg])).toEqual([
      ["2026-12-01", 81.5],
      ["2026-12-02", 81.2],
      ["2026-12-03", 80.9],
    ]);
    expect(p.skippedTotal).toBe(0);
  });

  it("duplicates, missing date and implausible weight are skipped with reasons", () => {
    const biometrics = [
      { weight: 81500, calendarDate: "2026-12-01" },
      { weight: 81500, calendarDate: "2026-12-01" },
      { weight: 81500 },
      { weight: 9000, calendarDate: "2026-12-02" },
    ];
    const p = previewGarminWellness({ biometrics }, []);
    expect(p.days).toBe(1);
    expect(p.skipped).toMatchObject({ duplicate: 1, missing_date: 1, out_of_range: 1 });
  });

  it("existing Garmin files are read as before", () => {
    const p = previewGarminWellness({ summaries, hrv }, []);
    expect(p.fieldCounts.weight_kg).toBe(0);
    expect(p.fieldCounts).toMatchObject({ resting_hr: 2, hrv_ms: 1 });
  });
});
