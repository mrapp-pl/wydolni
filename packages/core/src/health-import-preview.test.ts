import { describe, expect, it } from "vitest";
import { buildHealthImportPreview, classifyGarminFile, groupGarminFiles, previewGarminWellness } from "./health-import-preview";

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
