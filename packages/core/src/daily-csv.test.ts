import { describe, expect, it } from "vitest";
import { DAILY_CSV_HEADER, dailyCsvHasRows, dailyExportCsv } from "./daily-csv";

const lines = (csv: string) => csv.replace(/^﻿/, "").split("\r\n").filter(Boolean);

describe("dailyExportCsv", () => {
  it("pins the header (snapshot) and the BOM", () => {
    const csv = dailyExportCsv({ from: "2026-12-01", to: "2026-12-02" });
    expect(csv.startsWith("﻿")).toBe(true);
    expect(lines(csv)).toEqual([
      "data;kcal;białko (g);węglowodany (g);tłuszcz (g);woda (ml);waga (kg);sen (h:mm);tętno spoczynkowe;HRV (ms);kroki;treningi (liczba);dystans (km);czas treningu;siłownia: sesje;siłownia: serie;siłownia: tonaż (kg)",
    ]);
    expect(DAILY_CSV_HEADER).toHaveLength(17);
    expect(dailyCsvHasRows(csv)).toBe(false);
  });

  it("joins one row per local day and leaves missing data empty, never 0", () => {
    const csv = dailyExportCsv({
      from: "2026-12-01",
      to: "2026-12-04",
      meals: [
        { day: "2026-12-01", kcal: 500, protein_g: 30, carbs_g: 60, fat_g: 10 },
        { day: "2026-12-01", kcal: 700.4, protein_g: 20.25, carbs_g: 80, fat_g: 20 },
      ],
      water: [{ day: "2026-12-01", ml: 1500 }],
      wellness: [{ day: "2026-12-03", weight_kg: 70.5, sleep_minutes: 455, resting_hr: 52, steps: 8000 }],
      activities: [
        { local_date: "2026-12-03", started_at: "2026-12-03T06:00:00Z", sport: "run", title: null, distance_m: 10000, duration_s: 3000, avg_hr: null, max_hr: null, elevation_gain_m: null, rpe: null, notes: null },
        { local_date: "2026-12-03", started_at: "2026-12-03T18:00:00Z", sport: "run", title: null, distance_m: 5000, duration_s: 1500, avg_hr: null, max_hr: null, elevation_gain_m: null, rpe: null, notes: null },
      ],
    });
    expect(lines(csv).slice(1)).toEqual([
      "2026-12-01;1200;50,3;140,0;30,0;1500;;;;;;;;;;;",
      "2026-12-03;;;;;;70,50;7:35;52;;8000;2;15,00;1:15:00;;;",
    ]);
    expect(dailyCsvHasRows(csv)).toBe(true);
  });

  it("skips Strava rows and days outside the range", () => {
    const csv = dailyExportCsv({
      from: "2026-12-02",
      to: "2026-12-02",
      meals: [{ day: "2026-12-01", kcal: 100, protein_g: 1, carbs_g: 1, fat_g: 1 }],
      activities: [{ local_date: "2026-12-02", started_at: "x", sport: "run", title: null, distance_m: 1000, duration_s: 300, avg_hr: null, max_hr: null, elevation_gain_m: null, rpe: null, notes: null, source: "strava" }],
    });
    expect(lines(csv)).toHaveLength(1);
  });

  it("returns only the header for an invalid or reversed range", () => {
    expect(lines(dailyExportCsv({ from: "2026-12-05", to: "2026-12-01" }))).toHaveLength(1);
    expect(lines(dailyExportCsv({ from: "bad", to: "2026-12-01" }))).toHaveLength(1);
    expect(lines(dailyExportCsv({ from: "0001-01-01", to: "9999-12-31", meals: [{ day: "2026-12-01", kcal: 1, protein_g: 1, carbs_g: 1, fat_g: 1 }] }))).toHaveLength(1);
  });

  it("treats meals with no values as no nutrition data", () => {
    const csv = dailyExportCsv({ from: "2026-12-01", to: "2026-12-01", meals: [{ day: "2026-12-01", kcal: null, protein_g: null, carbs_g: null, fat_g: null }] });
    expect(lines(csv)).toHaveLength(1);
  });
});
