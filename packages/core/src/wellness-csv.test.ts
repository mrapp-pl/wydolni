import { describe, expect, it } from "vitest";
import { mapWellnessCsv, previewWellnessCsv, WELLNESS_CSV_MAX_ROWS, wellnessToCsv } from "./wellness-csv";
import type { WellnessRow } from "./wellness";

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

describe("steps and self-ratings (#2233, #2235, #2240)", () => {
  it("steps: Polish and English headers, thousands separators, range", () => {
    const r = mapWellnessCsv("Data;Kroki\n2026-12-01;10500\n2026-12-02;10 500\n2026-12-03;10,500\n2026-12-04;250000\n2026-12-05;7,5\n");
    expect(r.records.map((x) => (x.kind === "steps" ? x.count : null))).toEqual([10500, 10500, 10500]);
    expect(r.errors).toEqual([
      { line: 5, reason: "out_of_range", column: "steps" },
      { line: 6, reason: "bad_number", column: "steps" },
    ]);
    expect(previewWellnessCsv("date,steps\n2026-12-01,8000\n", []).preview.rows[0]?.steps).toBe(8000);
  });

  it("a daily step total repeated for one day replaces the earlier one; rows with a time add up", () => {
    expect(previewWellnessCsv("date,steps\n2026-12-01,8000\n2026-12-01,9000\n", []).preview.rows[0]?.steps).toBe(9000);
    expect(previewWellnessCsv("date,steps\n2026-12-01 08:00,800\n2026-12-01 09:00,900\n", []).preview.rows[0]?.steps).toBe(1700);
  });

  it("ratings: the form's scales, counts and overwrites; out-of-range cells are row errors", () => {
    const text = "Data;Gotowość (1–10);Jakość snu (1–5);Nastrój;Energia\n2026-12-01;8;4;3;5\n2026-12-02;11;6;0;abc\n";
    const p = previewWellnessCsv(text, [{ day: "2026-12-01", readiness: 4, mood: 3 }]);
    expect(p.ignoredColumns).toEqual([]);
    expect(p.preview.rows).toEqual([{ day: "2026-12-01", source: "csv_import", readiness: 8, sleep_quality: 4, mood: 3, energy: 5 }]);
    expect(p.preview.overwrites).toEqual([{ day: "2026-12-01", fields: ["readiness"] }]);
    expect(p.preview.fieldCounts).toMatchObject({ readiness: 1, sleep_quality: 1, mood: 1, energy: 1, steps: 0 });
    expect(p.errors).toEqual([
      { line: 3, reason: "out_of_range", column: "readiness" },
      { line: 3, reason: "out_of_range", column: "sleep_quality" },
      { line: 3, reason: "out_of_range", column: "mood" },
      { line: 3, reason: "bad_number", column: "energy" },
    ]);
    expect(mapWellnessCsv("date,readiness\n2026-12-01,5\n").records).toHaveLength(1);
  });

  it("a sleep app's percentage column is skipped, not read as a rating", () => {
    const r = mapWellnessCsv("date,sleep,Sleep Quality\n2026-12-01,7:30,85%\n");
    expect(r.ignoredColumns).toEqual(["Sleep Quality"]);
    expect(r.errors).toEqual([]);
  });
});

describe("wellnessToCsv", () => {
  const HEADER = "data;waga kg;sen h;tętno spoczynkowe bpm;HRV ms;kroki;gotowość 1–10;jakość snu 1–5;nastrój 1–5;energia 1–5";
  const rows: WellnessRow[] = [
    { day: "2026-12-02", weight_kg: 72.15, sleep_minutes: 405, resting_hr: 51, hrv_ms: 66.4, steps: 10500, readiness: 8, sleep_quality: 4, mood: 3, energy: 5 },
    { day: "2026-12-01", weight_kg: 72.4, sleep_minutes: null, resting_hr: null, hrv_ms: null },
    { day: "2026-12-03", steps: 9000 },
    { day: "2026-12-05", readiness: 7 },
    { day: "2026-12-06", mood: 2 },
  ];

  it("writes a BOM, the import header, decimal commas and sorted days, skipping empty days", () => {
    const csv = wellnessToCsv([...rows, { day: "2026-12-04", weight_kg: null, steps: null }]);
    expect(csv.startsWith(`\uFEFF${HEADER}\r\n`)).toBe(true);
    expect(csv.trim().split("\r\n").slice(1)).toEqual([
      "2026-12-01;72,4;;;;;;;;",
      "2026-12-02;72,15;6:45;51;66,4;10500;8;4;3;5",
      "2026-12-03;;;;;9000;;;;",
      "2026-12-05;;;;;;7;;;",
      "2026-12-06;;;;;;;;2;",
    ]);
  });

  it("round-trips every column: no errors, no skipped columns, the same values, nothing to overwrite", () => {
    const csv = wellnessToCsv(rows);
    const same = previewWellnessCsv(csv, rows);
    expect(same.fileError).toBeNull();
    expect(same.errors).toEqual([]);
    expect(same.ignoredColumns).toEqual([]);
    expect(same.preview.overwrites).toEqual([]);
    const restored = previewWellnessCsv(csv, []).preview.rows.map(({ source: _source, ...r }) => r);
    const stored = rows
      .map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null)))
      .sort((a, b) => String(a.day).localeCompare(String(b.day)));
    expect(restored).toEqual(stored);
  });

  it("a file exported before these columns existed imports as before", () => {
    const p = previewWellnessCsv("\uFEFFdata;waga kg;sen h;tętno spoczynkowe bpm;HRV ms\r\n2026-12-02;72,1;6:45;51;66\r\n", []);
    expect(p.errors).toEqual([]);
    expect(p.preview.rows).toEqual([{ day: "2026-12-02", source: "csv_import", weight_kg: 72.1, sleep_minutes: 405, resting_hr: 51, hrv_ms: 66 }]);
  });

  it("returns only the header for an empty log", () => {
    expect(wellnessToCsv([])).toBe(`\uFEFF${HEADER}\r\n`);
  });
});

describe("device exports (#2105)", () => {
  it("Oura: summary_date, sleep in seconds, lowest heart rate, average HRV; other columns listed as skipped", () => {
    const text = [
      "summary_date,score,total_sleep_duration,lowest_heart_rate,average_hrv,temperature_delta",
      "2026-12-01,82,27000,48,61,-0.1",
      "2026-12-02,75,25230,50,,0.2",
    ].join("\n");
    const r = mapWellnessCsv(text);
    expect(r.layout).toBe("oura");
    expect(r.ignoredColumns).toEqual(["score", "temperature_delta"]);
    expect(r.errors).toEqual([]);
    const p = previewWellnessCsv(text, []);
    expect(p.layout).toBe("oura");
    expect(p.preview.rows.map((x) => [x.day, x.sleep_minutes, x.resting_hr, x.hrv_ms])).toEqual([
      ["2026-12-01", 450, 48, 61],
      ["2026-12-02", 421, 50, undefined],
    ]);
  });

  it("Oura API style: `day` and an ISO timestamp with a zone go to the Warsaw day", () => {
    const text = "day,total_sleep_duration,average_hrv\n2026-12-01T23:30:00Z,28800,58\n";
    const p = previewWellnessCsv(text, []);
    expect(p.preview.rows[0]).toMatchObject({ day: "2026-12-02", sleep_minutes: 480, hrv_ms: 58 });
  });

  it("Withings weight file: quoted headers with units and a local timestamp", () => {
    const text = [
      'Date,"Weight (kg)","Fat mass (kg)","Bone mass (kg)","Muscle mass (kg)","Hydration (kg)",Comments',
      '"2026-12-01 07:32:10",72.40,14.1,3.0,55.2,40.1,',
      '"2026-12-02 07:30:00",72.15,,,,,',
    ].join("\n");
    const r = mapWellnessCsv(text);
    expect(r.layout).toBe("withings");
    expect(r.ignoredColumns).toEqual(["Fat mass (kg)", "Bone mass (kg)", "Muscle mass (kg)", "Hydration (kg)", "Comments"]);
    expect(previewWellnessCsv(text, []).preview.rows.map((x) => [x.day, x.weight_kg])).toEqual([["2026-12-01", 72.4], ["2026-12-02", 72.2]]);
  });

  it("Withings sleep file: night on the wake-up day (`to`), duration in seconds", () => {
    const text = "from,to,light (s),deep (s),rem (s),awake (s),duration (s)\n2026-12-01 23:10,2026-12-02 06:40,12000,6000,5400,600,23400\n";
    const r = mapWellnessCsv(text);
    expect(r.layout).toBe("withings");
    expect(previewWellnessCsv(text, []).preview.rows[0]).toMatchObject({ day: "2026-12-02", sleep_minutes: 390 });
  });

  it("Fitbit: body file (Date, Weight, BMI, Fat) and sleep file (Start/End Time, Minutes Asleep)", () => {
    const body = "Date,Weight,BMI,Fat\n2026-12-01,71.2,22.4,18\n";
    const rb = mapWellnessCsv(body);
    expect(rb.layout).toBe("fitbit");
    expect(rb.ignoredColumns).toEqual(["BMI", "Fat"]);
    expect(previewWellnessCsv(body, []).preview.rows[0]).toMatchObject({ day: "2026-12-01", weight_kg: 71.2 });

    const sleep = "Start Time,End Time,Minutes Asleep,Minutes Awake,Number of Awakenings,Time in Bed\n2026-12-01 23:05,2026-12-02 06:50,421,44,3,465\n";
    const rs = mapWellnessCsv(sleep);
    expect(rs.layout).toBe("fitbit");
    expect(previewWellnessCsv(sleep, []).preview.rows[0]).toMatchObject({ day: "2026-12-02", sleep_minutes: 421 });
  });

  it("generic files are unchanged: layout generic, nothing skipped", () => {
    const r = mapWellnessCsv("Data;Waga;Sen;Tętno spoczynkowe;HRV\n2026-12-01;72,4;7:30;52;60\n");
    expect(r.layout).toBe("generic");
    expect(r.ignoredColumns).toEqual([]);
    expect(r.records).toHaveLength(4);
  });

  it("a duplicate day keeps the last value, as before", () => {
    const text = "summary_date,total_sleep_duration\n2026-12-01,27000\n2026-12-01,28800\n";
    expect(previewWellnessCsv(text, []).preview.rows).toEqual([expect.objectContaining({ day: "2026-12-01", sleep_minutes: 480 })]);
  });
});

describe("review fixes on #2131", () => {
  it("two sleep sessions of one night add up (session rows keep their real start and end)", () => {
    const text = "Start Time,End Time,Minutes Asleep\n2026-12-01 23:00,2026-12-02 02:00,180\n2026-12-02 02:30,2026-12-02 06:30,240\n";
    expect(previewWellnessCsv(text, []).preview.rows).toEqual([expect.objectContaining({ day: "2026-12-02", sleep_minutes: 420 })]);
    // the order of the rows does not matter
    const swapped = "Start Time,End Time,Minutes Asleep\n2026-12-02 02:30,2026-12-02 06:30,240\n2026-12-01 23:00,2026-12-02 02:00,180\n";
    expect(previewWellnessCsv(swapped, []).preview.rows[0]?.sleep_minutes).toBe(420);
  });

  it("daily summary rows (date only) still keep one value per day, whatever the row order", () => {
    const text = "summary_date,total_sleep_duration\n2026-12-01,28800\n2026-12-01,27000\n";
    const rows = previewWellnessCsv(text, []).preview.rows;
    expect(rows).toHaveLength(1);
    expect([450, 480]).toContain(rows[0]?.sleep_minutes);
  });

  it("Fitbit bare Weight: asks for the unit and applies the user's choice", () => {
    const body = "Date,Weight,BMI,Fat\n2026-12-01,160,22.4,18\n";
    const asked = previewWellnessCsv(body, []);
    expect(asked.needsWeightUnit).toBe(true);
    expect(previewWellnessCsv(body, [], { weightUnit: "lb" }).preview.rows[0]?.weight_kg).toBe(72.6);
    // a unit in the header wins and no question is asked
    expect(previewWellnessCsv('Date,"Weight (kg)"\n2026-12-01,72\n', []).needsWeightUnit).toBe(false);
    expect(previewWellnessCsv("date,weight\n2026-12-01,72\n", []).needsWeightUnit).toBe(false);
  });

  it("Fitbit's own export: Body / Sleep sections, dashed month-first dates and AM/PM times", () => {
    const text = [
      "Body",
      "Date,Weight,BMI,Fat",
      '"12-01-2026","160.2","22.4","0"',
      '"12-02-2026","159.8","22.3","0"',
      "",
      "Sleep",
      "Start Time,End Time,Minutes Asleep,Minutes Awake,Number of Awakenings,Time in Bed",
      '"12-01-2026 11:05PM","12-02-2026 2:00AM","170","5","1","175"',
      '"12-02-2026 2:30AM","12-02-2026 6:50AM","250","10","2","260"',
      "",
    ].join("\n");
    const r = mapWellnessCsv(text, { weightUnit: "lb" });
    expect(r.fileError).toBeNull();
    expect(r.errors).toEqual([]);
    expect(r.layout).toBe("fitbit");
    expect(r.needsWeightUnit).toBe(true);
    const rows = previewWellnessCsv(text, [], { weightUnit: "lb" }).preview.rows;
    expect(rows.map((x) => [x.day, x.weight_kg ?? null, x.sleep_minutes ?? null])).toEqual([
      ["2026-12-01", 72.7, null],
      ["2026-12-02", 72.5, 420],
    ]);
  });

  it("dashed day-first dates are recognised when a day above 12 appears", () => {
    const text = "Date,Weight\n13-01-2026,72\n02-01-2026,71\n";
    expect(previewWellnessCsv(text, []).preview.rows.map((x) => x.day)).toEqual(["2026-01-02", "2026-01-13"]);
  });

  it("a lone header word with no table under it is not a section", () => {
    expect(mapWellnessCsv("weight\n70\n").fileError).toBe("no_day_column");
  });
});

describe("review round 3 on #2131", () => {
  it("dashed dates are day-first in a generic sheet, even when every day is 12 or less", () => {
    const text = "Data;Waga\n05-12-2026;72,4\n06-12-2026;72,1\n";
    expect(previewWellnessCsv(text, []).preview.rows.map((x) => x.day)).toEqual(["2026-12-05", "2026-12-06"]);
  });
  it("a number above 12 in the second position shows month-first even in a generic sheet", () => {
    const text = "Date,Weight\n12-25-2026,72\n";
    expect(previewWellnessCsv(text, []).preview.rows.map((x) => x.day)).toEqual(["2026-12-25"]);
  });
  it("Fitbit's export stays month-first with small numbers", () => {
    const text = "Date,Weight,BMI,Fat\n12-05-2026,72,22,0\n";
    expect(previewWellnessCsv(text, [], { weightUnit: "kg" }).preview.rows.map((x) => x.day)).toEqual(["2026-12-05"]);
  });
  it("a date with a time and a zone word parses again", () => {
    const r = mapWellnessCsv("date,weight\n2026-12-02 00:00:00 UTC,72\n2026-12-03 anything,71\n");
    expect(r.errors).toEqual([]);
    expect(previewWellnessCsv("date,weight\n2026-12-02 00:00:00 UTC,72\n", []).preview.rows[0]?.day).toBe("2026-12-02");
  });
});
