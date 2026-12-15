import { describe, expect, it } from "vitest";
import { mapHealthRecords } from "./health-import";
import { classifyZeppFile, parseZeppExport, previewZeppTexts } from "./zepp-export";

const sleep = [
  "date,deepSleepTime,shallowSleepTime,wakeTime,start,stop,REMTime,naps",
  // night 1.12 → 2.12 (stop 2.12 05:30 UTC = 06:30 Warsaw): 120 + 300 = 420 min
  "2026-12-01,120,300,15,1796166000,1796189400,0,",
  "2026-12-02,0,0,0,0,0,0,", // no data that day
  "2026-12-03,90,,10,2026-12-03 22:00:00+0000,2026-12-04 05:00:00+0000,,", // light missing → 90 min
  "2026-12-04,100,200,0,1796336000,,0,", // no stop
].join("\n");
const hr = ["date,time,heartRate", ...["01:00", "01:10", "01:20", "03:00", "03:05", "03:10", "12:00"].map((t, i) => `2026-12-02,${t},${[60, 58, 59, 52, 51, 53, 90][i]}`), "2026-12-02,xx,50", "bad,01:00,50"].join("\n");
const body = ["timestamp,weight,height,bmi", "1796198400,74.6,180,23", "1796284800,0,180,0", "1796284800,,180,"].join("\n");

describe("classifyZeppFile", () => {
  it("by folder or name; other files are not recognised", () => {
    expect(classifyZeppFile("SLEEP/SLEEP_1765.csv")).toBe("sleep");
    expect(classifyZeppFile("export/HEARTRATE_AUTO/HEARTRATE_AUTO_1765.csv")).toBe("heartRate");
    expect(classifyZeppFile("BODY/BODY_1765.csv")).toBe("body");
    expect(classifyZeppFile("ACTIVITY/ACTIVITY_1765.csv")).toBeNull();
    expect(classifyZeppFile("SLEEP/readme.txt")).toBeNull();
  });
});

describe("parseZeppExport", () => {
  const files = [
    { name: "SLEEP/SLEEP_1.csv", text: sleep },
    { name: "HEARTRATE_AUTO/HEARTRATE_AUTO_1.csv", text: hr },
    { name: "BODY/BODY_1.csv", text: body },
    { name: "SPORT/SPORT_1.csv", text: "a,b\n1,2" },
  ];

  it("maps nights to the wake-up day with deep + light minutes, rhr from night buckets, weight in kg", () => {
    const r = parseZeppExport(files);
    expect(r.unrecognized).toEqual(["SPORT/SPORT_1.csv"]);
    const wellness = mapHealthRecords(r.records).wellness;
    expect(wellness.find((w) => w.day === "2026-12-02")).toMatchObject({ sleep_minutes: 420, resting_hr: 52, weight_kg: 74.6 });
    expect(wellness.find((w) => w.day === "2026-12-04")).toMatchObject({ sleep_minutes: 90 });
    expect(r.records.every((x) => x.source === "csv_import")).toBe(true);
  });

  it("counts malformed rows instead of failing", () => {
    const reasons = parseZeppExport(files).skipped.map((s) => `${s.file}:${s.reason}`).sort();
    expect(reasons).toEqual(["body:bad_range", "body:bad_range", "heartRate:missing_date", "heartRate:missing_time", "sleep:missing_time"]);
  });

  it("a duplicated file is counted once", () => {
    const r = parseZeppExport([files[2]!, files[2]!]);
    expect(r.records).toHaveLength(1);
    expect(r.skipped.filter((s) => s.reason === "duplicate")).toHaveLength(1);
  });

  it("unknown header in a known folder is unrecognised", () => {
    expect(parseZeppExport([{ name: "SLEEP/x.csv", text: "foo,bar\n1,2" }]).unrecognized).toEqual(["SLEEP/x.csv"]);
  });
});

describe("previewZeppTexts", () => {
  it("builds the shared preview, implausible weight counted by mapHealthRecords", () => {
    const { preview } = previewZeppTexts([{ name: "BODY/BODY_1.csv", text: "timestamp,weight\n1796198400,74.6\n1796284800,900" }], []);
    expect(preview.fieldCounts.weight_kg).toBe(1);
    expect(preview.implausible.weight_kg).toBe(1);
  });
});
