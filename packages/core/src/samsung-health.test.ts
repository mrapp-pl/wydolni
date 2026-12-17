import { describe, expect, it } from "vitest";
import { isSamsungHealthCsv, mapSamsungHealthCsv } from "./samsung-health";
import { mapWellnessCsv, previewWellnessCsv } from "./wellness-csv";

// Hand-written fixtures in the shape of Samsung Health's "Download personal data" files (never a real person's data).
const WEIGHT = [
  "com.samsung.health.weight,6302002,2",
  "start_time,com.samsung.health.weight.weight,body_fat,time_offset,datauuid,",
  "2026-12-01 06:30:00.000,72.4,18.1,UTC+0100,a1,",
  "2026-12-01 19:00:00.000,72.9,,UTC+0100,a2,",
  "2026-12-01 23:30:00.000,72.0,,UTC+0100,a3,", // 00:30 on 2 Dec in Warsaw
  "bad,72.0,,UTC+0100,a4,",
  "2026-12-03 06:30:00.000,900,,UTC+0100,a5,",
].join("\n");

const SLEEP = [
  "com.samsung.shealth.sleep,6302001,7",
  "com.samsung.health.sleep.start_time,com.samsung.health.sleep.end_time,efficiency,time_offset,com.samsung.health.sleep.datauuid",
  "2026-12-01 22:05:00.000,2026-12-02 05:40:00.000,91,UTC+0100,s1",
  "2026-12-02 12:30:00.000,2026-12-02 13:10:00.000,80,UTC+0100,s2", // nap, same wake-up day
  "2026-12-02 21:50:00.000,2026-12-03 06:20:00.000,88,UTC+0100,s3",
  "2026-12-03 07:00:00.000,2026-12-03 06:00:00.000,,UTC+0100,s4",
].join("\n");

describe("Samsung Health CSV (#2151)", () => {
  it("recognises the metadata line", () => {
    expect(isSamsungHealthCsv(WEIGHT)).toBe(true);
    expect(isSamsungHealthCsv("﻿" + SLEEP)).toBe(true);
    expect(isSamsungHealthCsv("date,weight\n2026-12-01,72")).toBe(false);
  });

  it("weight: Warsaw day from UTC times, last weigh-in of a day wins, bad and implausible rows reported", () => {
    const r = mapSamsungHealthCsv(WEIGHT);
    expect(r.kind).toBe("weight");
    expect(r.records.map((x) => (x.kind === "weight" ? [x.id, x.value] : null))).toEqual([
      ["samsung:weight:2026-12-01", 72.9],
      ["samsung:weight:2026-12-02", 72],
    ]);
    expect(r.badLines).toEqual([6, 7]);
    expect(r.ignoredColumns).toEqual(["body_fat", "datauuid"]);
  });

  it("sleep: longest session per wake-up day, naps skipped, reversed rows reported", () => {
    const r = mapSamsungHealthCsv(SLEEP);
    expect(r.kind).toBe("sleep");
    expect(r.naps).toBe(1);
    expect(r.badLines).toEqual([6]);
    const p = previewWellnessCsv(SLEEP, []);
    expect(p.layout).toBe("samsung");
    expect(p.preview.rows.map((x) => [x.day, x.sleep_minutes])).toEqual([["2026-12-02", 455], ["2026-12-03", 510]]);
  });

  it("other Samsung files are not body data", () => {
    const r = mapWellnessCsv("com.samsung.shealth.tracker.pedometer_step_count,6302002,3\nstart_time,count\n2026-12-01 06:00:00.000,100\n");
    expect(r.fileError).toBe("no_value_columns");
    expect(r.layout).toBe("samsung");
  });

  it("generic files are untouched", () => {
    expect(mapWellnessCsv("date,weight\n2026-12-01,72").layout).toBe("generic");
  });
});
