import { describe, expect, it } from "vitest";
import { mapWellnessCsv, previewWellnessCsv, WELLNESS_CSV_MAX_ROWS, wellnessToCsv } from "./wellness-csv";

describe("mapWellnessCsv", () => {
  it("imports weight from a PL file with Data;Waga and decimal commas", () => {
    const r = mapWellnessCsv("Data;Waga\n01.12.2026;72,4\n2026-12-02;72,1\n");
    expect(r.fileError).toBeNull();
    expect(r.delimiter).toBe(";");
    expect(r.errors).toEqual([]);
    const p = previewWellnessCsv("Data;Waga\n01.12.2026;72,4\n2026-12-02;72,1\n", []);
    expect(p.preview.days).toBe(2);
    expect(p.preview.rows[0]).toMatchObject({ day: "2026-12-01", weight_kg: 72.4, source: "csv_import" });
    expect(p.preview.fieldCounts.weight_kg).toBe(2);
  });

  it("maps an English file with all four measurements", () => {
    const text = "date,weight kg,sleep,resting hr,hrv\n2026-12-01,70.5,7:30,52,64\n";
    const p = previewWellnessCsv(text, []);
    expect(p.preview.rows[0]).toMatchObject({ day: "2026-12-01", weight_kg: 70.5, sleep_minutes: 450, resting_hr: 52, hrv_ms: 64 });
  });

  it("converts pounds and reads sleep hours / minutes by header or size", () => {
    const lb = previewWellnessCsv("date,weight lb\n2026-12-01,160\n", []);
    expect(lb.preview.rows[0]?.weight_kg).toBe(72.6);
    const h = previewWellnessCsv("sen h\tdata\n7,5\t2026-12-01\n", []);
    expect(h.preview.rows[0]?.sleep_minutes).toBe(450);
    const m = previewWellnessCsv("date,sleep min\n2026-12-01,420\n2026-12-02,7h 15\n", []);
    expect(m.preview.rows.map((x) => x.sleep_minutes)).toEqual([420, 435]);
  });

  it("rejects values outside HEALTH_LIMITS with a reason and line number", () => {
    const r = mapWellnessCsv("date,weight,resting hr\n2026-12-01,720,52\n2026-12-02,72,500\n");
    expect(r.errors).toEqual([
      { line: 2, reason: "out_of_range", column: "weight" },
      { line: 3, reason: "out_of_range", column: "restingHr" },
    ]);
    expect(r.records.map((x) => x.kind)).toEqual(["resting_hr", "weight"]);
  });

  it("reports bad days, bad numbers and empty rows", () => {
    const r = mapWellnessCsv("date,weight\nyesterday,70\n2026-12-01,abc\n2026-12-02,\n");
    expect(r.errors).toEqual([
      { line: 2, reason: "bad_day", column: "day" },
      { line: 3, reason: "bad_number", column: "weight" },
      { line: 4, reason: "no_values" },
    ]);
  });

  it("returns file errors", () => {
    expect(mapWellnessCsv("   ").fileError).toBe("empty");
    expect(mapWellnessCsv("weight\n70\n").fileError).toBe("no_day_column");
    expect(mapWellnessCsv("date,notes\n2026-12-01,hi\n").fileError).toBe("no_value_columns");
    const big = "date,weight\n" + "2026-12-01,70\n".repeat(WELLNESS_CSV_MAX_ROWS + 1);
    expect(mapWellnessCsv(big).fileError).toBe("too_many_rows");
    expect(mapWellnessCsv(big.replace(/\n$/, "").split("\n").slice(0, WELLNESS_CSV_MAX_ROWS + 1).join("\n")).fileError).toBeNull();
  });

  it("lists overwrites of existing days and keeps the last value for a repeated day", () => {
    const p = previewWellnessCsv("date,weight\n2026-12-01,71\n2026-12-01,72\n", [{ day: "2026-12-01", weight_kg: 70 }]);
    expect(p.preview.days).toBe(1);
    expect(p.preview.rows[0]?.weight_kg).toBe(72);
    expect(p.preview.overwrites).toEqual([{ day: "2026-12-01", fields: ["weight_kg"] }]);
    expect(p.preview.newDays).toBe(0);
  });
});

describe("steps column (#2233)", () => {
  it("reads PL and EN headers, keeps old files working and checks the range", () => {
    const pl = mapWellnessCsv("Data;Kroki\n2026-12-01;10500\n2026-12-02;250000\n");
    expect(pl.records).toEqual([{ kind: "steps", source: "csv_import", id: "csv:2:steps", start: "2026-12-01T10:00:00Z", end: "2026-12-01T10:00:00Z", count: 10500 }]);
    expect(pl.errors).toEqual([{ line: 3, reason: "out_of_range", column: "steps" }]);
    expect(mapWellnessCsv("date,steps\n2026-12-01,8000\n").records).toHaveLength(1);
    const old = mapWellnessCsv("data;waga kg\n2026-12-01;72,4\n");
    expect(old.fileError).toBeNull();
    expect(old.records.map((r) => r.kind)).toEqual(["weight"]);
  });
});

describe("readiness column (#2235)", () => {
  it("reads 'Gotowość (1–10)' / 'readiness', checks the 1–10 range and lists overwrites", () => {
    const r = mapWellnessCsv("Data;Gotowość (1–10)\n2026-12-01;8\n2026-12-02;11\n");
    expect(r.records).toEqual([{ kind: "readiness", source: "csv_import", id: "csv:2:readiness", at: "2026-12-01T10:00:00Z", value: 8 }]);
    expect(r.errors).toEqual([{ line: 3, reason: "out_of_range", column: "readiness" }]);
    expect(mapWellnessCsv("date,readiness\n2026-12-01,5\n").records).toHaveLength(1);
    const p = previewWellnessCsv("data;gotowość\n2026-12-01;6\n", [{ day: "2026-12-01", readiness: 4 }]);
    expect(p.preview.overwrites).toEqual([{ day: "2026-12-01", fields: ["readiness"] }]);
  });
});

describe("wellnessToCsv", () => {
  const rows = [
    { day: "2026-12-02", weight_kg: 72.1, sleep_minutes: 405, resting_hr: 51, hrv_ms: 66 },
    { day: "2026-12-01", weight_kg: 72.4, sleep_minutes: null, resting_hr: null, hrv_ms: null },
    { day: "2026-12-03", weight_kg: null, sleep_minutes: null, resting_hr: null, hrv_ms: null, steps: 9000 },
    { day: "2026-12-05", weight_kg: null, sleep_minutes: null, resting_hr: null, hrv_ms: null, steps: null, readiness: 7 },
  ];

  it("writes a BOM, the import header, decimal commas and sorted days, skipping empty days", () => {
    const csv = wellnessToCsv([...rows, { day: "2026-12-04", weight_kg: null, sleep_minutes: null, resting_hr: null, hrv_ms: null, steps: null }]);
    expect(csv.startsWith("﻿data;waga kg;sen h;tętno spoczynkowe bpm;HRV ms;kroki;gotowość 1–10")).toBe(true);
    // #2233: a steps-only day is exported too; #2235: so is a readiness-only day
    expect(csv.trim().split("\r\n").slice(1)).toEqual(["2026-12-01;72,4;;;;;", "2026-12-02;72,1;6:45;51;66;;", "2026-12-03;;;;;9000;", "2026-12-05;;;;;;7"]);
  });

  it("round-trips: re-import has no errors and changes nothing", () => {
    const csv = wellnessToCsv(rows);
    const result = mapWellnessCsv(csv);
    expect(result.fileError).toBeNull();
    expect(result.errors).toEqual([]);
    const p = previewWellnessCsv(csv, rows);
    expect(p.errors).toEqual([]);
    expect(p.preview.days).toBe(4);
    expect(p.preview.overwrites).toEqual([]);
    expect(p.preview.rows.find((r) => r.day === "2026-12-05")?.readiness).toBe(7);
    expect(p.preview.fieldCounts.readiness).toBe(1);
    expect(p.preview.rows.find((r) => r.day === "2026-12-03")?.steps).toBe(9000);
  });

  it("returns only the header for an empty log", () => {
    expect(wellnessToCsv([])).toBe("\uFEFFdata;waga kg;sen h;tętno spoczynkowe bpm;HRV ms;kroki;gotowość 1–10\r\n");
  });
});
