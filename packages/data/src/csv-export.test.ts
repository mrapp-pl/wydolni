import { describe, expect, it } from "vitest";
import { csvExportName, loadCsvExport } from "./csv-export";
import { LOCAL_USER_ID } from "./index";
import { localCollection } from "./collection";
import { memoryStore } from "./store";
import type { Tables } from "@wydolni/db";
import { activitiesToCsv } from "@wydolni/core/activity-csv";
import { createActivitiesRepo } from "./activities";
import { createRacesRepo } from "./races";
import { createShoesRepo } from "./shoes";
import { createStrengthRepo } from "./strength";

describe("loadCsvExport", () => {
  it("returns null for empty data (no empty files)", async () => {
    const store = memoryStore();
    expect(await loadCsvExport(store, "training", "2026-12-07")).toBeNull();
    expect(await loadCsvExport(store, "body", "2026-12-07")).toBeNull();
    expect(await loadCsvExport(store, "strength", "2026-12-07")).toBeNull();
  });

  it("builds the strength CSV from the user's own programs, one row per ticked set (#2108)", async () => {
    const store = memoryStore();
    let n = 0;
    const repo = createStrengthRepo(store, { newId: () => `id${++n}`, now: () => new Date(Date.UTC(2026, 11, 1, 10, 0, n)) });
    const program = await repo.createProgram({ title: "Siła" });
    const a = await repo.addSession(program.id, 1, "A");
    const hip = await repo.addPrescription(a.id, { exercise: "hip thrust", reps_text: "8", sets: 3, load_text: "40kg" });
    await repo.addPrescription(a.id, { exercise: "nietknięte", reps_text: "8", sets: 3 });
    expect(await loadCsvExport(store, "strength", "2026-12-07")).toBeNull();
    await repo.logSet(hip.id, { set_no: 1 });
    await repo.logSet(hip.id, { set_no: 2, load_kg: 45 });
    await repo.updateProgram(program.id, { status: "archived" });
    const out = await loadCsvExport(store, "strength", "2026-12-07");
    expect(out?.name).toBe("wydolni-silownia-2026-12-07.csv");
    const lines = out!.text.replace(/^\uFEFF/, "").split("\r\n").filter(Boolean);
    expect(lines.slice(1)).toEqual([
      "2026-12-01;Siła;1;A;hip thrust;1;;8;40;;8;40;;zmienione;;;",
      "2026-12-01;Siła;1;A;hip thrust;2;;8;40;;8;45;;zmienione;;;",
    ]);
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

describe("loadCsvExport — shoes in the journal CSV (#2247)", () => {
  it("writes the pair's name (retired pairs too); empty without a pair", async () => {
    const store = memoryStore();
    const shoes = createShoesRepo(store);
    const named = await shoes.add({ brand: "Marka", model: "Model A", nickname: "Szybkie" });
    const retired = await shoes.add({ brand: "Marka", model: "Model B" });
    await shoes.retire(retired.id, "2026-12-01");
    const repo = createActivitiesRepo(store);
    const run = (day: string, shoe_id: string | null) => repo.addManual({ started_at: `${day}T07:00:00.000Z`, local_date: day, distance_m: 10000, duration_s: 3000, shoe_id });
    await run("2026-12-01", named.id);
    await run("2026-12-02", retired.id);
    await run("2026-12-03", null);
    const out = await loadCsvExport(store, "training", "2026-12-07");
    const cells = out!.text.trimEnd().split("\r\n").map((l) => l.split(";").at(-1));
    expect(cells).toEqual(["buty", "Szybkie", "Marka Model B", ""]);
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
    const rows = out!.text.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toContain("2026-10-18;Dycha;");
    expect(rows[1]).toContain(";40:00;4:00;");
    expect(rows[2]).toContain("2027-03-29;Półmaraton;;21,098;A;zaplanowany");
  });
});
