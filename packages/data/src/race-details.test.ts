import { describe, expect, it } from "vitest";
import { DEFAULT_FUEL_PRODUCTS } from "@wydolni/core/fueling";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import { prepareImport } from "@wydolni/core/activity-model";
import { createActivitiesRepo } from "./activities";
import { createFuelRepo, isValidFuelInput } from "./fuel";
import { createPlanRepo } from "./plan";
import { createConsentsRepo } from "./consents";
import { loadRaceHub } from "./race-hub";
import { createWellnessRepo } from "./wellness";
import { createRacesRepo, readPacing } from "./races";
import { memoryStore } from "./store";

describe("szczegóły startu w pacing_plan", () => {
  it("setDetails dopisuje godzinę, trasę, fueling i buty, nie ruszając prognozy; null-owe pola usuwa", async () => {
    const races = createRacesRepo(memoryStore());
    const r = await races.add({ name: "HM", raceDate: "2027-03-28", distanceKm: 21.0975, priority: "A", pacing: { prediction: { fast: 5300, slow: 5420 } } });
    await races.setDetails(r.id, {
      startTime: "09:00",
      course: { points: [[0, 100], [100, 102], [21098, 101]], sourceDistanceM: 21180, name: "Trasa" },
      elevationGainM: 60,
      elevationLossM: 59,
      fuel: { productIds: ["default-gel-25"], carbsPerHourG: 60, caffeine: true, aidStationsKm: [5, 10] },
      shoeId: "s1",
    });
    const p = readPacing((await races.get(r.id))!.pacing_plan);
    expect(p).toMatchObject({ prediction: { fast: 5300, slow: 5420 }, startTime: "09:00", elevationGainM: 60, elevationLossM: 59, shoeId: "s1" });
    expect(p.course!.points).toHaveLength(3);
    expect(p.fuel).toEqual({ productIds: ["default-gel-25"], carbsPerHourG: 60, caffeine: true, aidStationsKm: [5, 10] });
    await races.setDetails(r.id, { course: undefined, shoeId: undefined });
    const after = readPacing((await races.get(r.id))!.pacing_plan);
    expect(after.course).toBeUndefined();
    expect(after.shoeId).toBeUndefined();
    expect(after.startTime).toBe("09:00");
  });

  it("zapis prognozy z formularza (setPacing) zachowuje szczegóły ze strony startu", async () => {
    const races = createRacesRepo(memoryStore());
    const r = await races.add({ name: "10K", raceDate: "2027-04-10", distanceKm: 10, priority: "B" });
    await races.setDetails(r.id, { startTime: "10:30", fuel: { productIds: [] } });
    await races.setPacing(r.id, { prediction: { fast: 2300, slow: 2360 }, elevationGainM: 20 }, 2330);
    const row = (await races.get(r.id))!;
    expect(readPacing(row.pacing_plan)).toMatchObject({ startTime: "10:30", fuel: { productIds: [] }, prediction: { fast: 2300, slow: 2360 } });
    expect(row.predicted_time_s).toBe(2330);
  });

  it("wynik z aktywnością i splitami", async () => {
    const races = createRacesRepo(memoryStore());
    const r = await races.add({ name: "5K", raceDate: "2027-05-01", distanceKm: 5, priority: "C" });
    const res = await races.setResult(r.id, { officialTimeS: 1140, activityId: "a1", splits: [{ km: 1, s: 225 }] });
    expect(res).toMatchObject({ activity_id: "a1", splits: [{ km: 1, s: 225 }] });
    const edited = await races.setResult(r.id, { officialTimeS: 1138 });
    expect(edited.activity_id).toBe("a1");
  });

  it("readPacing odrzuca uszkodzone pola", () => {
    expect(readPacing({ startTime: "25:00", course: { points: [[0, 1], [0, 2]], sourceDistanceM: 10 }, fuel: { productIds: "x" } })).toEqual({});
    expect(readPacing({ fuel: { productIds: ["a", 3], weightKg: -1, aidStationsKm: [5, "x", -2] } })).toEqual({
      fuel: { productIds: ["a"], aidStationsKm: [5] },
    });
  });
});

describe("createFuelRepo", () => {
  it("własne produkty po domyślnych; walidacja granic", async () => {
    const fuel = createFuelRepo(memoryStore());
    const row = await fuel.add({ name: "  Mój żel  ", kind: "gel", carbsG: 30, sodiumMg: 60, caffeineMg: 0 });
    expect(row).toMatchObject({ name: "Mój żel", carbs_g: 30, volume_ml: null });
    const all = await fuel.all();
    expect(all).toHaveLength(DEFAULT_FUEL_PRODUCTS.length + 1);
    expect(all.at(-1)).toEqual({ id: row.id, name: "Mój żel", kind: "gel", carbsG: 30, sodiumMg: 60, caffeineMg: 0 });
    await expect(fuel.add({ name: "", kind: "gel", carbsG: 30 })).rejects.toThrow();
    expect(isValidFuelInput({ name: "x", kind: "drink", carbsG: 200 })).toBe(false);
    expect(isValidFuelInput({ name: "x", kind: "drink", carbsG: 30, volumeMl: 500, caffeineMg: 400 })).toBe(false);
    await fuel.update(row.id, { name: "Żel 2", kind: "gel", carbsG: 40 });
    expect((await fuel.list())[0]).toMatchObject({ name: "Żel 2", carbs_g: 40 });
    await fuel.remove(row.id);
    expect(await fuel.list()).toEqual([]);
  });
});

describe("loadRaceHub", () => {
  it("start, blok z planu, aktywność z dnia startu ze strumieniem, waga, lekcje, poprzedni start", async () => {
    const store = memoryStore();
    const races = createRacesRepo(store);
    const old = await races.add({ name: "Dycha", raceDate: "2026-10-18", distanceKm: 10, priority: "B" });
    await races.setResult(old.id, { officialTimeS: 2322, lessons: "Km 1 za szybko" });
    const hm = await races.add({ name: "HM", raceDate: "2026-11-01", distanceKm: 5, priority: "A" });
    const plan = createPlanRepo(store);
    await plan.add({ day: "2026-10-25", distanceKm: 12 });
    await plan.add({ day: "2026-10-10", distanceKm: 8 }); // przed poprzednim startem — w oknie danych, blok utnie
    const acts = createActivitiesRepo(store);
    await acts.addImported(
      prepareImport({ format: "gpx", sport: "run", title: "Start", startedAt: "2026-11-01T09:00:00.000Z", samples: syntheticSamples([{ durationS: 1200, speed: 1000 / 240 }]), laps: [], device: {} }),
    );
    await createWellnessRepo(store).saveDay("2026-10-30", { weight_kg: 71.5, sleep_minutes: 420 });
    await createFuelRepo(store).add({ name: "Mój żel", kind: "gel", carbsG: 30 });

    const data = (await loadRaceHub(store, hm.id, "2026-11-02"))!;
    expect(data.race.id).toBe(hm.id);
    expect(data.previousRaceDate).toBe("2026-10-18");
    expect(data.planDays.map((d) => d.day)).toEqual(["2026-10-10", "2026-10-25"]);
    expect(data.activity?.title).toBe("Start");
    expect(data.samples!.length).toBeGreaterThan(100);
    expect(data.latestWeightKg).toBe(71.5);
    expect(data.sleepNights).toEqual([]); // no health-data consent: nights are not handed to the screen (#2165)
    await createConsentsRepo(store).grant("health_data", { text: "Zgoda testowa", channel: "web" });
    expect((await loadRaceHub(store, hm.id, "2026-11-02"))!.sleepNights).toEqual([{ day: "2026-10-30", sleepHours: 7 }]);
    expect(data.lessons).toEqual([{ raceId: old.id, name: "Dycha", date: "2026-10-18", text: "Km 1 za szybko" }]);
    expect(data.ownProducts).toHaveLength(1);
    expect(data.shoes).toBeNull();
    expect(await loadRaceHub(store, "nie-ma", "2026-11-02")).toBeNull();
  });
});
