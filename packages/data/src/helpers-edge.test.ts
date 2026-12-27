import { describe, expect, it } from "vitest";
import type { Tables } from "@wydolni/db";
import { LOCAL_USER_ID } from "./index";
import { catalogUnitId, newPlanDay, PHASE_TO_DB } from "./plan";
import { athleteInputFromZones } from "./profile";
import { raceIcsInput, raceKm, type RaceRow } from "./races";

describe("newPlanDay", () => {
  it("wypełnia wartości domyślne i znaczniki autora", () => {
    const row = newPlanDay({ day: "2026-12-01" });
    expect(row).toMatchObject({
      user_id: LOCAL_USER_ID,
      day: "2026-12-01",
      position: 0,
      catalog_unit_id: null,
      planned_distance_m: null,
      planned_duration_s: null,
      phase: null,
      status: "planned",
      coach_note: null,
      created_by: LOCAL_USER_ID,
      updated_by: LOCAL_USER_ID,
    });
  });

  it("zamienia km na zaokrąglone metry (także 0 km) i mapuje jednostkę oraz fazę", () => {
    expect(newPlanDay({ day: "2026-12-01", distanceKm: 10.0004 }).planned_distance_m).toBe(10000);
    expect(newPlanDay({ day: "2026-12-01", distanceKm: 0 }).planned_distance_m).toBe(0);
    const row = newPlanDay({ day: "2026-12-01", unit: "E1", phase: "B", status: "done", position: 2 });
    expect(row.catalog_unit_id).toBe(catalogUnitId("E1"));
    expect(row.phase).toBe("base");
    expect(row.status).toBe("done");
    expect(row.position).toBe(2);
  });
});

describe("raceKm", () => {
  it("przelicza metry na kilometry", () => {
    expect(raceKm({ distance_m: 21097 })).toBeCloseTo(21.097, 3);
    expect(raceKm({ distance_m: 0 })).toBe(0);
  });
});

describe("athleteInputFromZones", () => {
  it("zwraca null bez wersji stref", () => {
    expect(athleteInputFromZones(null)).toBeNull();
    expect(athleteInputFromZones(undefined)).toBeNull();
  });

  it("składa wejście z pól wiersza i odczytanej bazy temp", () => {
    const row = {
      pace_zones: { basis: { kind: "10k", timeSeconds: 2700 }, t10k: 2700 },
      hr_max: 190,
      lthr: 170,
      lt1_hr: 150,
      lt2_hr: 172,
      lt2_pace_s_per_km: 270,
    } as unknown as Tables<"athlete_zones">;
    expect(athleteInputFromZones(row)).toEqual({
      basis: { kind: "10k", timeSeconds: 2700 },
      t10k: 2700,
      hrmax: 190,
      lthr: 170,
      lt1: 150,
      lt2: 172,
      lt2PaceSecPerKm: 270,
    });
  });

  it("granice stref z raportu wracają z hr_zones; stara migawka i uszkodzona wartość = strefy wyliczane", () => {
    const base = { pace_zones: null, hr_max: 190, lthr: null, lt1_hr: 150, lt2_hr: 172, lt2_pace_s_per_km: null };
    const read = (hr_zones: unknown) => athleteInputFromZones({ ...base, hr_zones } as unknown as Tables<"athlete_zones">);
    expect(read({ source: "lab", zones: [], report: [110, 130, 150, 165, 178, 190] })).toMatchObject({ hrReport: [110, 130, 150, 165, 178, 190] });
    for (const old of [null, { source: "lab", zones: [] }, { report: [110, 130, 120, 165, 178, 190] }, "zepsute"]) expect(read(old)).not.toHaveProperty("hrReport");
  });

  it("uszkodzone pace_zones dają pustą bazę zamiast błędu", () => {
    const row = { pace_zones: "zepsute", hr_max: null, lthr: null, lt1_hr: null, lt2_hr: null, lt2_pace_s_per_km: null } as unknown as Tables<"athlete_zones">;
    expect(athleteInputFromZones(row)).toMatchObject({ basis: null, t10k: null, hrmax: null });
  });
});

describe("raceIcsInput", () => {
  const race = { id: "r1", name: "Dycha", race_date: "2027-05-01", distance_m: 10000, location: "Łódź", notes: null, goal_time_s: 3000, predicted_time_s: null, pacing_plan: null } as RaceRow;

  it("bez planu tempa: brak godziny i prognozy (wydarzenie całodniowe)", () => {
    expect(raceIcsInput(race)).toMatchObject({ id: "r1", date: "2027-05-01", km: 10, location: "Łódź", goalTimeS: 3000, startTime: null, prediction: null });
  });

  it("czyta godzinę startu i prognozę z planu tempa, ignoruje błędną godzinę", () => {
    const ok = raceIcsInput({ ...race, pacing_plan: { startTime: "09:30", prediction: { fast: 2900, slow: 3100 } } });
    expect(ok).toMatchObject({ startTime: "09:30", prediction: { fast: 2900, slow: 3100 } });
    expect(raceIcsInput({ ...race, pacing_plan: { startTime: "25:99" } }).startTime).toBeNull();
  });
});
