import { describe, expect, it } from "vitest";
import { csvExportName, loadCsvExport } from "./csv-export";
import { LOCAL_USER_ID } from "./index";
import { localCollection } from "./collection";
import { memoryStore } from "./store";
import type { Tables } from "@wydolni/db";
import { activitiesToCsv } from "@wydolni/core/activity-csv";
import { createActivitiesRepo } from "./activities";
import { createRacesRepo } from "./races";

describe("loadCsvExport", () => {
  it("returns null for empty data (no empty files)", async () => {
    const store = memoryStore();
    expect(await loadCsvExport(store, "training", "2026-12-07")).toBeNull();
    expect(await loadCsvExport(store, "body", "2026-12-07")).toBeNull();
  });

  it("names the files like the web export", () => {
    expect(csvExportName("training", "2026-12-07")).toBe("wydolni-treningi-2026-12-07.csv");
    expect(csvExportName("body", "2026-12-07")).toBe("wydolni-dane-ciala-2026-12-07.csv");
  });

  it("builds the body CSV from stored wellness days", async () => {
    const store = memoryStore();
    await localCollection<Tables<"wellness_days">>(store, "wellness_days").insert({
      user_id: LOCAL_USER_ID,
      day: "2026-11-04",
      weight_kg: 73.6,
      steps: null,
      sleep_minutes: 450,
      sleep_quality: null,
      mood: null,
      energy: null,
      resting_hr: 46,
      hrv_ms: 70,
      readiness: null,
      note: null,
      source: "manual",
    });
    const out = await loadCsvExport(store, "body", "2026-12-07");
    expect(out?.name).toBe("wydolni-dane-ciala-2026-12-07.csv");
    expect(out?.text).toContain("2026-11-04;73,6;7:30;46;70");
  });

  it("training CSV equals activitiesToCsv of the same rows", async () => {
    const store = memoryStore();
    const repo = createActivitiesRepo(store);
    await repo.activities.insert({
      user_id: LOCAL_USER_ID, source: "manual", sport: "run", started_at: "2026-11-03T07:00:00Z", local_date: "2026-11-03",
      distance_m: 10000, duration_s: 3000, elapsed_s: null, avg_hr: 150, max_hr: 170, avg_cadence: null, avg_power: null,
      elevation_gain_m: 40, elevation_loss_m: null, title: "Easy", notes: null, rpe: null, training_load: null, shoe_id: null,
      plan_day_id: null, catalog_unit_id: null, catalog_unit_code: null, external_id: null, source_synced_at: null, source_expires_at: null,
    });
    const out = await loadCsvExport(store, "training", "2026-12-07");
    expect(out?.text).toBe(activitiesToCsv(await repo.list()));
  });
});

describe("loadCsvExport — races (#2191)", () => {
  it("null without races; otherwise one row per race with its result", async () => {
    const store = memoryStore();
    expect(await loadCsvExport(store, "races", "2026-12-16")).toBeNull();
    const races = createRacesRepo(store);
    const r = await races.add({ name: "Dycha", raceDate: "2026-10-18", distanceKm: 10, priority: "B" });
    await races.setResult(r.id, { officialTimeS: 2400 });
    await races.add({ name: "Półmaraton", raceDate: "2027-03-29", distanceKm: 21.0975, priority: "A" });
    const out = await loadCsvExport(store, "races", "2026-12-16");
    expect(out?.name).toBe("wydolni-starty-2026-12-16.csv");
    const rows = out!.text.replace(/^﻿/, "").trimEnd().split("\r\n");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toContain("2026-10-18;Dycha;");
    expect(rows[1]).toContain(";40:00;4:00;");
    expect(rows[2]).toContain("2027-03-29;Półmaraton;;21,098;A;zaplanowany");
  });

  it("file names stay in the phone cleanup pattern", () => {
    expect(csvExportName("races", "2026-12-16")).toBe("wydolni-starty-2026-12-16.csv");
  });
});
