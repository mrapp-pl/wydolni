import { describe, expect, it } from "vitest";
import { mapHealthRecords } from "./health-import";
import { googleFitFileDay, isGoogleFitCsv, mapGoogleFitDailyCsv, mapGoogleFitTakeout } from "./google-fit-takeout";

// Hand-written fixtures in the shape of Google Takeout's Fit daily metrics (never a real person's data).
const SUMMARY = [
  "Date,Move Minutes count,Calories (kcal),Step count,Average weight (kg),Min heart rate (bpm)",
  "2026-12-01,45,2100,8421,72.4,52",
  "2026-12-02,10,1900,,,",
  "2026-12-03,0,1800,3000,900,10",
  "not-a-date,1,1,100,,",
].join("\n");

const SEGMENTS = [
  "Start time,End time,Step count,Average weight (kg),Min heart rate (bpm)",
  "2026-12-05T08:00:00+01:00,2026-12-05T08:15:00+01:00,1200,,58",
  "2026-12-05T09:00:00+01:00,2026-12-05T09:15:00+01:00,800,73.0,55",
  "2026-12-05T23:30:00-00:00,2026-12-05T23:45:00-00:00,50,,", // 00:30 on 6 Dec in Warsaw
].join("\n");

describe("Google Fit Takeout (#2394)", () => {
  it("recognises Fit metrics files and day-named files", () => {
    expect(isGoogleFitCsv(SUMMARY)).toBe(true);
    expect(isGoogleFitCsv(SEGMENTS)).toBe(true);
    expect(isGoogleFitCsv("a,b\n1,2")).toBe(false);
    expect(googleFitFileDay("Takeout/Fit/Daily activity metrics/2026-12-01.csv")).toBe("2026-12-01");
    expect(googleFitFileDay("Daily activity metrics.csv")).toBeNull();
  });

  it("summary: normal day, missing metrics, implausible values and a bad date are reported, not guessed", () => {
    const r = mapGoogleFitDailyCsv(SUMMARY);
    expect(r.shape).toBe("summary");
    expect(r.days.get("2026-12-01")).toEqual({ steps: 8421, weightKg: 72.4, minHr: 52 });
    expect(r.days.get("2026-12-02")).toEqual({});
    expect(r.days.get("2026-12-03")).toEqual({ steps: 3000 });
    expect(r.skipped.map((s) => [s.line, s.reason, s.field])).toEqual([
      [4, "out_of_range", "weight_kg"],
      [4, "out_of_range", "resting_hr"],
      [5, "bad_date", "date"],
    ]);
  });

  it("segments: steps add up, weight is averaged, lowest heart rate, Warsaw day from the timestamp", () => {
    const r = mapGoogleFitDailyCsv(SEGMENTS);
    expect(r.shape).toBe("segments");
    expect(r.days.get("2026-12-05")).toEqual({ steps: 2000, weightKg: 73, minHr: 55 });
    expect(r.days.get("2026-12-06")).toEqual({ steps: 50 });
  });

  it("reads Polish decimal commas with a semicolon delimiter", () => {
    const r = mapGoogleFitDailyCsv("Date;Step count;Average weight (kg)\n2026-12-01;1000;71,5\n");
    expect(r.days.get("2026-12-01")).toEqual({ steps: 1000, weightKg: 71.5 });
  });

  it("a per-day file without a date column takes the day from its name", () => {
    const r = mapGoogleFitDailyCsv("Start time,Step count\nxx,100\n", "2026-12-09.csv");
    expect(r.days.get("2026-12-09")).toEqual({ steps: 100 });
  });

  it("an unreadable number is reported, a BOM and an empty file do not crash", () => {
    const r = mapGoogleFitDailyCsv("﻿Date,Step count\n2026-12-01,12abc\n");
    expect(r.skipped).toEqual([{ line: 2, reason: "unreadable_number", field: "steps" }]);
    expect(mapGoogleFitDailyCsv("").shape).toBe("unknown");
  });

  it("limits: rows past the cap are counted, a huge file is refused", () => {
    const many = "Date,Step count\n" + "2026-12-01,1\n".repeat(200_005);
    expect(mapGoogleFitDailyCsv(many).truncatedRows).toBe(5);
    expect(mapGoogleFitDailyCsv("x".repeat(20_000_001)).truncatedRows).toBe(-1);
  });

  it("takeout: summary wins over segments for the same day, unrecognised files are named, records feed the import", () => {
    const r = mapGoogleFitTakeout([
      { name: "Fit/Daily activity metrics/Daily activity metrics.csv", text: SUMMARY },
      { name: "Fit/Daily activity metrics/2026-12-01.csv", text: "Start time,Step count\n2026-12-01T10:00:00+01:00,999\n" },
      { name: "Fit/Daily activity metrics/2026-12-05.csv", text: SEGMENTS },
      { name: "Fit/All Sessions/notes.csv", text: "a,b\n1,2" },
    ]);
    expect(r.unrecognized).toEqual(["Fit/All Sessions/notes.csv"]);
    expect(r.minHrDays).toBe(2);
    const steps = r.records.filter((x) => x.kind === "steps").map((x) => (x.kind === "steps" ? [x.id, x.count] : null));
    expect(steps).toEqual([["googlefit:steps:2026-12-01", 8421], ["googlefit:steps:2026-12-03", 3000], ["googlefit:steps:2026-12-05", 2000], ["googlefit:steps:2026-12-06", 50]]);
    const imported = mapHealthRecords(r.records);
    expect(imported.rejected).toEqual([]);
    expect(imported.wellness.find((w) => w.day === "2026-12-01")).toMatchObject({ steps: 8421, weight_kg: 72.4, resting_hr: 52 });
  });
});
