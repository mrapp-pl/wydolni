import { describe, expect, it } from "vitest";
import { mapHealthRecords } from "./health-import";
import { parseWhoopCyclesCsv, WHOOP_LIMITS } from "./whoop-export";

const head = "Cycle start time,Cycle end time,Cycle timezone,Recovery score %,Resting heart rate (bpm),Heart rate variability (ms),Skin temp (celsius),Day Strain,Sleep onset,Wake onset,Asleep duration (min),Nap";

describe("parseWhoopCyclesCsv", () => {
  it("maps a normal cycle to sleep, resting HR and HRV and ignores Whoop's scores", () => {
    const r = parseWhoopCyclesCsv([head, "2026-12-01 23:10:00,2026-12-02 22:40:00,UTC+01:00,88,47,71.46,33.1,12.4,2026-12-01 23:10:00,2026-12-02 06:40:00,420,false"].join("\n"));
    expect(r.problem).toBeNull();
    expect(r.records.map((x) => x.kind)).toEqual(["sleep", "resting_hr", "hrv"]);
    expect(r.records[0]).toMatchObject({ id: "sleep:2026-12-02", source: "whoop_export" });
    expect(r.records[1]).toMatchObject({ bpm: 47 });
    expect(r.records[2]).toMatchObject({ ms: 71.5 });
    const m = mapHealthRecords(r.records);
    expect(m.rejected).toEqual([]);
    expect(m.wellness[0]).toMatchObject({ day: "2026-12-02", sleep_minutes: 420, resting_hr: 47 });
  });

  it("puts the night on the Warsaw wake-up day when the member was in another time zone", () => {
    const r = parseWhoopCyclesCsv([head, "2026-12-01 20:00:00,2026-12-02 20:00:00,UTC-05:00,60,50,55,,,2026-12-01 22:00:00,2026-12-01 19:30:00,400,false"].join("\n"));
    // 19:30 at UTC-05:00 is 01:30 on 2 December in Warsaw
    expect(r.records[0]).toMatchObject({ id: "sleep:2026-12-02" });
  });

  it("skips naps, keeps a day with a missing HRV, and keeps the longest sleep of a duplicate day", () => {
    const r = parseWhoopCyclesCsv(
      [
        head,
        "2026-12-02 13:00:00,2026-12-02 14:00:00,UTC+01:00,,60,30,,,2026-12-02 13:00:00,2026-12-02 13:40:00,40,true",
        "2026-12-02 23:00:00,2026-12-03 22:00:00,UTC+01:00,,50,,,,2026-12-02 23:00:00,2026-12-03 06:00:00,360,false",
        "2026-12-03 06:30:00,2026-12-03 22:30:00,UTC+01:00,,51,58,,,2026-12-03 05:00:00,2026-12-03 06:30:00,420,false",
      ].join("\n"),
    );
    expect(r.naps).toBe(1);
    expect(r.duplicateDays).toBe(1);
    expect(r.records.filter((x) => x.id.endsWith("2026-12-03")).map((x) => x.kind)).toEqual(["sleep", "resting_hr", "hrv"]);
    expect(r.records.find((x) => x.kind === "resting_hr")).toMatchObject({ bpm: 51 });
  });

  it("falls back to the cycle start when there is no wake-up time, and ignores unknown columns", () => {
    const r = parseWhoopCyclesCsv(["Cycle start time,Cycle timezone,Resting heart rate (bpm),Something else", "2026-12-05 07:00:00,UTC+01:00,49,x"].join("\n"));
    expect(r.records).toEqual([expect.objectContaining({ kind: "resting_hr", id: "resting_hr:2026-12-05", bpm: 49 })]);
  });

  it("reports unparseable timestamps, bad numbers and out-of-range values by line without crashing", () => {
    const r = parseWhoopCyclesCsv(
      [
        head,
        "yesterday,,UTC+01:00,,50,60,,,,,420,false",
        "2026-12-04 06:00:00,,UTC+01:00,,abc,60,,,,2026-12-04 06:00:00,5,false",
        "2026-12-05 06:00:00,,UTC+01:00,,200,1000,,,,2026-12-05 06:00:00,420,false",
      ].join("\n"),
    );
    expect(r.rowErrors).toEqual([
      { line: 2, field: "date", reason: "bad_date" },
      { line: 3, field: "resting_hr", reason: "bad_number" },
      { line: 3, field: "sleep", reason: "out_of_range" },
      { line: 4, field: "resting_hr", reason: "out_of_range" },
      { line: 4, field: "hrv", reason: "out_of_range" },
    ]);
    expect(r.records.map((x) => x.id)).toEqual(["hrv:2026-12-04", "sleep:2026-12-05"]);
  });

  it("rejects a file without day or metric columns, and one over the size limit", () => {
    expect(parseWhoopCyclesCsv("a,b\n1,2").problem).toBe("no_day_column");
    expect(parseWhoopCyclesCsv("Cycle start time,x\n2026-12-01 06:00:00,1").problem).toBe("no_known_metric");
    expect(parseWhoopCyclesCsv("x".repeat(WHOOP_LIMITS.maxBytes + 1)).problem).toBe("too_large");
  });
});
