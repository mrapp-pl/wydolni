import { describe, expect, it } from "vitest";
import { mapHealthRecords } from "./health-import";
import { parseOuraSleepCsv } from "./oura-export";

const head = "day,type,total_sleep_duration,lowest_heart_rate,average_hrv,score";

describe("parseOuraSleepCsv", () => {
  it("maps a normal day to sleep, resting HR and HRV and ignores Oura's score", () => {
    const r = parseOuraSleepCsv([head, "2026-12-02,long_sleep,27000,48,62.4,90"].join("\n"));
    expect(r.problem).toBeNull();
    expect(r.records.map((x) => x.kind)).toEqual(["sleep", "resting_hr", "hrv"]);
    expect(r.records[1]).toMatchObject({ bpm: 48, source: "oura_export" });
    expect(r.records[2]).toMatchObject({ ms: 62.4 });
    const m = mapHealthRecords(r.records);
    expect(m.rejected).toEqual([]);
    expect(m.wellness[0]).toMatchObject({ sleep_minutes: 450, resting_hr: 48, source: "oura_export" });
  });
  it("skips naps, keeps a day with missing HRV, and keeps the longest sleep of a duplicate day", () => {
    const r = parseOuraSleepCsv([head, "2026-12-02,late_nap,1800,60,30,", "2026-12-03,long_sleep,21600,50,,", "2026-12-03,long_sleep,25200,51,55,"].join("\n"));
    expect(r.naps).toBe(1);
    expect(r.duplicateDays).toBe(1);
    expect(r.records.filter((x) => x.id.endsWith("2026-12-03")).map((x) => x.kind)).toEqual(["sleep", "resting_hr", "hrv"]);
    expect(r.records.find((x) => x.kind === "resting_hr")).toMatchObject({ bpm: 51 });
  });
  it("reads spaced headers, semicolons and decimal commas", () => {
    const r = parseOuraSleepCsv(["Date;Total Sleep Duration;Average HRV", "01.12.2026;25200;48,5"].join("\n"));
    expect(r.records.map((x) => x.kind)).toEqual(["sleep", "hrv"]);
    expect(r.records[1]).toMatchObject({ ms: 48.5 });
  });
  it("reports unparseable date, bad numbers and out-of-range values by line", () => {
    const r = parseOuraSleepCsv([head, "not a date,long_sleep,25000,50,60,", "2026-12-02,long_sleep,abc,300,2,", "2026-12-03,long_sleep,60,50,60,"].join("\n"));
    expect(r.rowErrors).toEqual([
      { line: 2, field: "date", reason: "bad_date" },
      { line: 3, field: "sleep", reason: "bad_number" },
      { line: 3, field: "resting_hr", reason: "out_of_range" },
      { line: 3, field: "hrv", reason: "out_of_range" },
      { line: 4, field: "sleep", reason: "out_of_range" },
    ]);
    expect(r.records.map((x) => x.kind)).toEqual(["resting_hr", "hrv"]);
  });
  it("rejects files without a day or any known metric, and oversized text", () => {
    expect(parseOuraSleepCsv("a,b\n1,2").problem).toBe("no_day_column");
    expect(parseOuraSleepCsv("day,score\n2026-12-01,80").problem).toBe("no_known_metric");
    expect(parseOuraSleepCsv("x".repeat(10_000_001)).problem).toBe("too_large");
  });
});
