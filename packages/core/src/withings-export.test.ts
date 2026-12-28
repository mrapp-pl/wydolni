import { describe, expect, it } from "vitest";
import { mapHealthRecords } from "./health-import";
import { parseWithingsWeightCsv } from "./withings-export";

const head = "Date,Weight (kg),Fat mass (kg),Bone mass (kg),Muscle mass (kg),Hydration (kg),Comments";

describe("parseWithingsWeightCsv", () => {
  it("reads normal rows and computes body fat percent from fat mass", () => {
    const r = parseWithingsWeightCsv([head, "2026-12-01 07:32:10,80.5,16.1,3,35,45,", "2026-12-02 07:10:00,80.1,,,,,"].join("\n"));
    expect(r.problem).toBeNull();
    expect(r.records.map((x) => x.id)).toEqual(["weight:2026-12-01", "weight:2026-12-02"]);
    expect(r.records[0]).toMatchObject({ kind: "weight", value: 80.5, unit: "kg", source: "withings_export" });
    expect(r.bodyFatPct).toEqual({ "2026-12-01": 20 });
    expect(r.rowErrors).toEqual([]);
  });
  it("keeps the first weigh-in of a Warsaw day and counts the rest", () => {
    const r = parseWithingsWeightCsv([head, "2026-12-01 19:00:00,81.2,,,,,", "2026-12-01 06:30:00,80.4,,,,,"].join("\n"));
    expect(r.records).toHaveLength(1);
    expect(r.records[0]).toMatchObject({ value: 80.4 });
    expect(r.extraWeighIns).toBe(1);
  });
  it("assigns a late UTC evening weigh-in to the next Warsaw day", () => {
    const r = parseWithingsWeightCsv([head, "2026-12-01 23:30:00,80,,,,,"].join("\n"));
    expect(r.records[0]?.id).toBe("weight:2026-12-02");
  });
  it("converts pounds and accepts a semicolon file with decimal commas", () => {
    const lb = parseWithingsWeightCsv(["Date,Weight (lb)", "2026-12-01 07:00:00,176.4"].join("\n"));
    expect(lb.records[0]).toMatchObject({ unit: "kg", value: 80.01 });
    const pl = parseWithingsWeightCsv(["Date;Weight (kg)", "2026-12-01 07:00:00;79,6"].join("\n"));
    expect(pl.records[0]).toMatchObject({ value: 79.6 });
  });
  it("reports bad date, bad number and impossible weight by line, without crashing", () => {
    const r = parseWithingsWeightCsv([head, "yesterday,80,,,,,", "2026-12-01 07:00:00,abc,,,,,", "2026-12-02 07:00:00,600,,,,,", "2026-12-03 07:00:00,,12,,,,"].join("\n"));
    expect(r.records).toEqual([]);
    expect(r.rowErrors).toEqual([
      { line: 2, reason: "bad_date" },
      { line: 3, reason: "bad_weight" },
      { line: 4, reason: "out_of_range" },
    ]);
  });
  it("ignores extra columns, BOM and blank lines; rejects other files and oversized text", () => {
    const r = parseWithingsWeightCsv(`﻿Date,Weight (kg),Extra\n\n2026-12-01 07:00:00,80,x\n`);
    expect(r.records).toHaveLength(1);
    expect(parseWithingsWeightCsv("a,b\n1,2").problem).toBe("no_weight_column");
    expect(parseWithingsWeightCsv("x".repeat(5_000_001)).problem).toBe("too_large");
  });
  it("feeds the shared import mapping", () => {
    const r = parseWithingsWeightCsv([head, "2026-12-01 07:00:00,80,,,,,"].join("\n"));
    const m = mapHealthRecords(r.records);
    expect(m.rejected).toEqual([]);
    expect(m.wellness[0]).toMatchObject({ weight_kg: 80, source: "withings_export" });
  });
});
