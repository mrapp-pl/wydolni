import { describe, expect, it } from "vitest";
import { activitiesToCsv, CSV_HEADER, csvText, type CsvActivity } from "./activity-csv";

const base: CsvActivity = {
  local_date: "2026-11-02",
  started_at: "2026-11-02T06:30:00.000Z",
  sport: "run",
  title: "Rozbieganie",
  distance_m: 10000,
  duration_s: 3000,
  avg_hr: 150,
  max_hr: 170,
  elevation_gain_m: 42.4,
  rpe: 5,
  notes: null,
};

describe("activitiesToCsv", () => {
  it("BOM, nagłówek, CRLF, przecinek dziesiętny, tempo z helperów", () => {
    const csv = activitiesToCsv([base]);
    expect(csv.startsWith("﻿data;start (UTC);rodzaj;nazwa;")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    // 42.4 m over 10 km → 4,2 m/km (#2229)
    expect(lines[1]).toBe("2026-11-02;2026-11-02T06:30:00.000Z;run;Rozbieganie;10,00;50:00;5:00;150;170;42;4,2;5;");
    expect(lines[2]).toBe("");
  });

  it("sortuje od najstarszej, pomija Stravę, puste pola dla braków i NaN/Infinity", () => {
    const old = { ...base, started_at: "2026-10-01T06:00:00.000Z", local_date: "2026-10-01", title: null, distance_m: null, duration_s: null, avg_hr: null, rpe: null, elevation_gain_m: Infinity };
    const strava = { ...base, source: "strava", title: "Ze Stravy" };
    const rows = activitiesToCsv([base, strava, old]).slice(1).split("\r\n");
    expect(rows).toHaveLength(4);
    expect(rows[1]).toBe("2026-10-01;2026-10-01T06:00:00.000Z;run;;;;;;170;;;;");
    expect(rows[2]).toContain("2026-11-02");
    expect(rows.join("")).not.toContain("Stravy");
  });

  it("zerowy dystans nie daje tempa, zerowy czas nie daje „Infinity”", () => {
    const line = activitiesToCsv([{ ...base, distance_m: 0, duration_s: 0 }]).split("\r\n")[1]!;
    expect(line).toContain(";0,00;0:00;;150;");
  });

  it("kolumna m/km (#2229): po przewyższeniu, pusta poniżej 1 km i bez danych", () => {
    expect(CSV_HEADER.indexOf("przewyższenie (m/km)")).toBe(CSV_HEADER.indexOf("przewyższenie (m)") + 1);
    const cell = (a: Partial<CsvActivity>) => activitiesToCsv([{ ...base, ...a }]).split("\r\n")[1]!.split(";")[10];
    expect(cell({ distance_m: 9000, elevation_gain_m: 610 })).toBe("67,8");
    expect(cell({ distance_m: 800, elevation_gain_m: 30 })).toBe("");
    expect(cell({ elevation_gain_m: null })).toBe("");
  });

  it("pusta lista = sam nagłówek", () => {
    expect(activitiesToCsv([]).split("\r\n")).toHaveLength(2);
  });
});

describe("csvText", () => {
  it("cytuje średnik, cudzysłów i nowe wiersze", () => {
    expect(csvText('a;b "c"\nd')).toBe('"a;b ""c""\nd"');
    expect(csvText("zwykły tekst")).toBe("zwykły tekst");
    expect(csvText(null)).toBe("");
  });

  it("neutralizuje formuły arkusza", () => {
    for (const bad of ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)", "\t=1", "\n=1"]) {
      expect(csvText(bad).replace(/^"/, "").startsWith("'")).toBe(true);
    }
    expect(csvText("5 km = dobrze")).toBe("5 km = dobrze");
  });
});
