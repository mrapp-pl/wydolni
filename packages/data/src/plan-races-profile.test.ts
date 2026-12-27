import { describe, expect, it } from "vitest";
import type { Tables } from "@wydolni/db";
import { localCollection, type NewRow } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { dayKindFromPlan } from "@wydolni/core/meals";
import { getUnit } from "@wydolni/core/catalog";
import { catalogCodeFromId, catalogUnitId, createPlanRepo, phaseFromDb, planDayEntry, planDayHeadline, planDayKm, planDayLine, planDayName, planDayOwnText, PHASE_TO_DB } from "./plan";
import { createProfileRepo, readPaceZones } from "./profile";
import { createRacesRepo, readPacing } from "./races";
import { createActivitiesRepo } from "./activities";
import { memoryStore } from "./store";

function clock() {
  let tick = 0;
  let seq = 0;
  return {
    now: () => new Date(Date.UTC(2026, 10, 2, 12, 0, tick++)),
    newId: () => `id-${String(seq++).padStart(4, "0")}`,
  };
}

describe("createPlanRepo", () => {
  it("id jednostki z kodu katalogu jest odwracalne i ma kształt UUID", () => {
    for (const code of ["E1", "P10", "S9", "K10", "D7", "G2"]) {
      const id = catalogUnitId(code);
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(catalogCodeFromId(id)).toBe(code);
    }
    expect(catalogCodeFromId("00000000-0000-4000-8000-000000000001")).toBeNull();
    expect(catalogCodeFromId(null)).toBeNull();
  });

  it("typ dnia żywienia z wiersza planu: kod jednostki, nie id katalogu", async () => {
    const plan = createPlanRepo(memoryStore(), clock());
    // generator zapisuje krótki długi bieg jako D1 z tytułem bez kodu („11 km spokojnie”)
    const long = await plan.add({ day: "2026-11-08", unit: "D1", distanceKm: 11, title: "11 km spokojnie", intensity: "L 11 km" });
    const strides = await plan.add({ day: "2026-11-05", unit: "K3", distanceKm: 7, title: "8×200 m" });
    const easy = await plan.add({ day: "2026-11-04", unit: "E1", distanceKm: 7, title: "7 km easy" });
    expect(planDayEntry(long).unit_code).toBe("D1");
    expect(dayKindFromPlan([planDayEntry(long)])).toBe("long");
    expect(dayKindFromPlan([planDayEntry(strides)])).toBe("quality");
    expect(dayKindFromPlan([planDayEntry(easy)])).toBe("easy");
  });

  it("fazy core ↔ baza", () => {
    for (const p of ["B", "B+", "S", "T", "R"] as const) expect(phaseFromDb(PHASE_TO_DB[p])).toBe(p);
    expect(phaseFromDb(null)).toBeNull();
  });

  it("dodaje dni, sortuje po dacie i pozycji, zmienia status", async () => {
    const plan = createPlanRepo(memoryStore(), clock());
    await plan.add({ day: "2026-11-05", unit: "V1", distanceKm: 10, phase: "B+" });
    const mon = await plan.add({ day: "2026-11-02", unit: "P4", distanceKm: 14.5, title: "4×2 km", intensity: "Q 8 km" });
    await plan.add({ day: "2026-11-12", unit: "E1", distanceKm: 8 });
    const week = await plan.listRange("2026-11-02", "2026-11-08");
    expect(week.map((d) => d.day)).toEqual(["2026-11-02", "2026-11-05"]);
    expect(week[0]).toMatchObject({ user_id: LOCAL_USER_ID, status: "planned", planned_distance_m: 14500, intensity: "Q 8 km" });
    expect(catalogCodeFromId(week[0]!.catalog_unit_id)).toBe("P4");
    expect(week[1]!.phase).toBe("build");
    expect(planDayKm(week[0]!)).toBe(14.5);
    const done = await plan.setStatus(mon.id, "done");
    expect(done.status).toBe("done");
  });

  it("nowy blok zastępuje tylko dni „plan”, zostawia wykonane", async () => {
    const plan = createPlanRepo(memoryStore(), clock());
    const a = await plan.add({ day: "2026-11-02", unit: "P4", distanceKm: 14 });
    await plan.add({ day: "2026-11-03", unit: "E1", distanceKm: 8 });
    await plan.add({ day: "2026-12-01", unit: "E1", distanceKm: 8 });
    await plan.setStatus(a.id, "done");
    const res = await plan.replacePlanned("2026-11-02", "2026-11-30", [
      { day: "2026-11-02", unit: "P1", distanceKm: 10 },
      { day: "2026-11-04", unit: "E1", distanceKm: 7 },
      { day: "2026-12-05", unit: "E1", distanceKm: 7 },
    ]);
    expect(res).toEqual({ removed: 1, added: 1, coachKept: 0 });
    const all = await plan.all();
    expect(all.map((d) => [d.day, d.status, catalogCodeFromId(d.catalog_unit_id)])).toEqual([
      ["2026-11-02", "done", "P4"],
      ["2026-11-04", "planned", "E1"],
      ["2026-12-01", "planned", "E1"],
    ]);
  });

  it("wykonanie: biegi z kolekcji activities zsumowane po dniu; brak dziennika = pusto", async () => {
    const store = memoryStore();
    const plan = createPlanRepo(store, clock());
    expect(await plan.executed("2026-11-01", "2026-11-30")).toEqual([]);
    const activities = localCollection<Tables<"activities">>(store, "activities", clock());
    const base: Omit<NewRow<Tables<"activities">>, "local_date" | "distance_m" | "sport"> = {
      user_id: LOCAL_USER_ID,
      started_at: "2026-11-02T06:00:00Z",
      duration_s: 3000,
      source: "manual",
      avg_cadence: null,
      avg_hr: null,
      avg_power: null,
      catalog_unit_id: null,
      elapsed_s: null,
      elevation_gain_m: null,
      elevation_loss_m: null,
      external_id: null,
      max_hr: null,
      notes: null,
      plan_day_id: null,
      rpe: null,
      shoe_id: null,
      source_expires_at: null,
      source_synced_at: null,
      title: null,
      training_load: null,
    };
    await activities.insert({ ...base, local_date: "2026-11-02", distance_m: 10000, sport: "run" });
    await activities.insert({ ...base, local_date: "2026-11-02", distance_m: 3000, sport: "run" });
    await activities.insert({ ...base, local_date: "2026-11-03", distance_m: 40000, sport: "ride" });
    expect(await plan.executed("2026-11-01", "2026-11-30")).toEqual([
      { date: "2026-11-02", distanceKm: 13, durationS: 6000, count: 2, planDayIds: [] },
    ]);
    // executedRuns: osobne wpisy bez sumowania, bez jazdy rowerem, ze źródłem (do wykluczenia Stravy)
    await activities.insert({ ...base, local_date: "2026-12-01", distance_m: 5000, sport: "treadmill", source: "strava" });
    expect(await plan.executedRuns("2026-11-01", "2026-11-30")).toEqual([
      { date: "2026-11-02", distanceKm: 10, durationS: 3000, source: "manual", rpe: null, unitCode: null, sport: "run", avgHr: null, avgCadence: null },
      { date: "2026-11-02", distanceKm: 3, durationS: 3000, source: "manual", rpe: null, unitCode: null, sport: "run", avgHr: null, avgCadence: null },
    ]);
    expect(await plan.executedRuns("2026-12-01", "2026-12-31")).toEqual([
      { date: "2026-12-01", distanceKm: 5, durationS: 3000, source: "strava", rpe: null, unitCode: null, sport: "treadmill", avgHr: null, avgCadence: null },
    ]);
    // RPE, catalog unit code and average HR come through (easy-run effort, aerobic efficiency trend)
    const rated = { ...base, local_date: "2027-01-05", distance_m: 6000, sport: "run" as const, rpe: 4, catalog_unit_code: "E1", avg_hr: 142, avg_cadence: 172 };
    await activities.insert(rated);
    expect(await plan.executedRuns("2027-01-01", "2027-01-31")).toEqual([{ date: "2027-01-05", distanceKm: 6, durationS: 3000, source: "manual", rpe: 4, unitCode: "E1", sport: "run", avgHr: 142, avgCadence: 172 }]);
  });
});

describe("runDates", () => {
  it("a run linked to another day's session covers that day only", async () => {
    const store = memoryStore();
    const plan = createPlanRepo(store);
    const journal = createActivitiesRepo(store);
    const monday = await plan.add({ day: "2026-12-07", unit: "E1", title: null, distanceKm: 8 });
    const run = (date: string) => journal.addManual({ started_at: `${date}T07:00:00.000Z`, local_date: date, sport: "treadmill", distance_m: 8000, duration_s: 2900 });
    const late = await run("2026-12-08");
    await run("2026-12-10");
    expect(await plan.runDates("2026-12-07", "2026-12-13")).toEqual(["2026-12-08", "2026-12-10"]);
    await journal.update(late.id, { plan_day_id: monday.id });
    expect(await plan.runDates("2026-12-07", "2026-12-13")).toEqual(["2026-12-07", "2026-12-10"]);
  });

  const setup = () => {
    const store = memoryStore();
    const plan = createPlanRepo(store);
    const journal = createActivitiesRepo(store);
    const session = (day: string) => plan.add({ day, unit: "E1", title: null, distanceKm: 8 });
    const run = async (date: string, linkedTo?: string) => {
      const row = await journal.addManual({ started_at: `${date}T07:00:00.000Z`, local_date: date, sport: "run", distance_m: 8000, duration_s: 2900 });
      if (linkedTo) await journal.update(row.id, { plan_day_id: linkedTo });
    };
    return { plan, session, run };
  };

  it("a run up to 7 days outside the range covers the session it is linked to, on both sides", async () => {
    const { plan, session, run } = setup();
    await run("2026-11-30", (await session("2026-12-07")).id);
    await run("2026-12-20", (await session("2026-12-13")).id);
    await run("2026-12-06"); // no link: its own day is outside the range
    expect(await plan.runDates("2026-12-07", "2026-12-13")).toEqual(["2026-12-07", "2026-12-13"]);
  });

  it("a run linked to a session outside the range does not count for its own date", async () => {
    const { plan, session, run } = setup();
    await session("2026-12-07");
    await run("2026-12-07", (await session("2026-12-06")).id);
    expect(await plan.runDates("2026-12-07", "2026-12-13")).toEqual([]);
  });

  it("a link to a deleted session: the run's own date counts", async () => {
    const { plan, session, run } = setup();
    const gone = await session("2026-12-08");
    await run("2026-12-09", gone.id);
    await plan.remove(gone.id);
    expect(await plan.runDates("2026-12-07", "2026-12-13")).toEqual(["2026-12-09"]);
  });

  it("names the sessions a day's runs are linked to", async () => {
    const { plan, session, run } = setup();
    const a = await session("2026-12-08");
    await run("2026-12-08", a.id);
    await run("2026-12-08");
    expect(await plan.executed("2026-12-07", "2026-12-13")).toMatchObject([{ date: "2026-12-08", count: 2, planDayIds: [a.id] }]);
  });
});

describe("createRacesRepo", () => {
  it("lista po dacie, najbliższe starty, wynik oznacza start jako ukończony", async () => {
    const store = memoryStore();
    const races = createRacesRepo(store, clock());
    const a = await races.add({
      name: " Dycha ",
      raceDate: "2027-01-10",
      distanceKm: 10,
      priority: "A",
      pacing: { prediction: { fast: 2350, slow: 2400 }, basis: { distanceKm: 5, timeS: 1140 } },
      predictedTimeS: 2375,
    });
    await races.add({ name: "Parkrun", raceDate: "2026-11-21", distanceKm: 5, priority: "C" });
    expect((await races.list()).map((r) => r.name)).toEqual(["Parkrun", "Dycha"]);
    expect(a.distance_m).toBe(10000);
    expect((await races.upcoming("2026-12-01")).map((r) => r.name)).toEqual(["Dycha"]);

    await races.setResult(a.id, { officialTimeS: 2412.4 });
    const again = await races.setResult(a.id, { officialTimeS: 2410, lessons: "km 1 za szybko" });
    expect(again.official_time_s).toBe(2410);
    expect(await races.allResults()).toHaveLength(1);
    expect((await races.get(a.id))?.status).toBe("finished");
    expect(await races.upcoming("2026-12-01")).toEqual([]);
    expect(await races.calibrationHistory()).toEqual([{ raceId: a.id, predicted: { fast: 2350, slow: 2400 }, actualSeconds: 2410 }]);
    await expect(races.setResult(a.id, { officialTimeS: 0 })).rejects.toThrow();
  });

  it("usunięcie startu usuwa wynik i odpina dni planu", async () => {
    const store = memoryStore();
    const races = createRacesRepo(store, clock());
    const plan = createPlanRepo(store, clock());
    const r = await races.add({ name: "HM", raceDate: "2027-03-01", distanceKm: 21.0975, priority: "B" });
    expect(r.distance_m).toBe(21097.5);
    const day = await plan.add({ day: "2027-03-01", raceId: r.id, distanceKm: 21.1 });
    await races.setResult(r.id, { officialTimeS: 5400 });
    await races.remove(r.id);
    expect(await races.list()).toEqual([]);
    expect(await races.allResults()).toEqual([]);
    expect((await plan.days.get(day.id))?.race_id).toBeNull();
  });

  it("pacing_plan czytany ostrożnie", () => {
    expect(readPacing(null)).toEqual({});
    expect(readPacing({ prediction: { fast: 10, slow: 5 } })).toEqual({});
    expect(readPacing({ prediction: { fast: 5, slow: 10 }, elevationGainM: 40, basis: { distanceKm: "x" } })).toEqual({
      prediction: { fast: 5, slow: 10 },
      elevationGainM: 40,
    });
  });
});

describe("createProfileRepo", () => {
  it("profil ma id użytkownika, zapis częściowy i oświadczenie 16+", async () => {
    const profile = createProfileRepo(memoryStore(), clock());
    expect(await profile.get()).toBeNull();
    const p = await profile.save({ birthYear: 1990, level: "B", ageConfirmed: true });
    expect(p.id).toBe(LOCAL_USER_ID);
    expect(p.age_confirmed_at).not.toBeNull();
    const q = await profile.save({ level: "C" });
    expect(q).toMatchObject({ id: LOCAL_USER_ID, birth_year: 1990, level: "C", age_confirmed_at: p.age_confirmed_at });
    expect(await profile.profiles.list()).toHaveLength(1);
  });

  it("wersje stref: obowiązuje najnowsza z valid_from ≤ dzień, historia zostaje", async () => {
    const profile = createProfileRepo(memoryStore(), clock());
    await profile.addVersion({ validFrom: "2026-10-01", source: "race", hrMax: 200, paceZones: { basis: { kind: "10k", timeSeconds: 2400 }, t10k: 240 } });
    await profile.addVersion({ validFrom: "2026-11-01", source: "lab_test", lt1Hr: 160, lt2Hr: 182, paceZones: { basis: null, t10k: 238 } });
    await profile.addVersion({ validFrom: "2026-12-01", source: "race", paceZones: { basis: null, t10k: 235 } });
    expect((await profile.history()).map((z) => z.valid_from)).toEqual(["2026-12-01", "2026-11-01", "2026-10-01"]);
    const cur = await profile.current("2026-11-15");
    expect(cur?.source).toBe("lab_test");
    expect(readPaceZones(cur?.pace_zones).t10k).toBe(238);
    expect(await profile.current("2026-09-01")).toBeNull();
  });

  it("pace_zones czytane ostrożnie", () => {
    expect(readPaceZones({ basis: { kind: "10k", timeSeconds: 2400 }, t10k: 240 })).toEqual({ basis: { kind: "10k", timeSeconds: 2400 }, t10k: 240 });
    expect(readPaceZones({ basis: { kind: "test30", distanceKm: 7 } })).toEqual({ basis: { kind: "test30", distanceKm: 7 }, t10k: null });
    expect(readPaceZones({ basis: { kind: "marathon", timeSeconds: 1 }, t10k: -5 })).toEqual({ basis: null, t10k: null });
    expect(readPaceZones("x")).toEqual({ basis: null, t10k: null });
  });

  it("name: saved trimmed, empty = none, longer than the column is refused; other saves keep it", async () => {
    const repo = createProfileRepo(memoryStore());
    expect((await repo.save({ displayName: " Ola " })).display_name).toBe("Ola");
    expect((await repo.save({ level: "B" })).display_name).toBe("Ola");
    await expect(repo.save({ displayName: "a".repeat(81) })).rejects.toThrow(RangeError);
    expect((await repo.save({ displayName: "  " })).display_name).toBeNull();
  });
});

describe("planDayHeadline", () => {
  const day = (code: string | null, title: string | null, km: number, raceId: string | null = null) => ({
    race_id: raceId,
    catalog_unit_id: code ? catalogUnitId(code) : null,
    title,
    planned_distance_m: km * 1000,
  });

  it("główny tekst = skalowana rozpiska, nazwa katalogu tylko w etykiecie", () => {
    expect(planDayHeadline(day("D1", "11 km spokojnie", 11))).toEqual({
      text: "11 km spokojnie",
      km: null,
      catalog: { code: "D1", name: "Wybieganie 16–18 km", slug: "d1" },
    });
    const p1 = planDayHeadline(day("P1", "15 min ciągiem", 9));
    expect(p1).toMatchObject({ text: "15 min ciągiem", km: 9, catalog: { code: "P1", slug: "p1" } });
    expect(p1.text).not.toContain(p1.catalog!.name!);
  });

  it("repetitions of the day do not stand next to the catalog's number of repetitions", () => {
    expect(planDayHeadline(day("P3", "3×1 km", 9))).toEqual({ text: "3×1 km", km: 9, catalog: { code: "P3", name: null, slug: "p3" } });
  });

  it("dzień dodany ręcznie (tytuł = nazwa jednostki) → same km, nazwa w etykiecie", () => {
    expect(planDayHeadline(day("D1", "Wybieganie 16–18 km", 12.5))).toEqual({
      text: "12,5 km",
      km: null,
      catalog: { code: "D1", name: "Wybieganie 16–18 km", slug: "d1" },
    });
    // bez km zostaje nazwa jednostki — bez powtórzenia jej w etykiecie
    expect(planDayHeadline(day("D1", null, 0))).toEqual({ text: "Wybieganie 16–18 km", km: null, catalog: { code: "D1", name: null, slug: "d1" } });
  });

  it("own description: the unit named after numbers gives way to its category", () => {
    const own = { ...day("P4", "5×2 km", 14), description: "6×1 km po 4:05, przerwa 2 min" };
    expect(planDayHeadline(own)).toEqual({ text: "14 km", km: null, catalog: { code: "P4", name: "Próg", slug: "p4" } });
    expect(planDayName(own)).toBe("Próg");
    expect(planDayLine(own)).toBe("14 km · Próg");
    expect(planDayHeadline({ ...own, planned_distance_m: 0 })).toMatchObject({ text: "Próg", catalog: { name: null } });
    // a unit named with words, and a title scaled by the generator, stay
    expect(planDayName({ ...day("E7", "Easy w terenie", 9), description: "Las, bez zegarka" })).toBe("Easy w terenie");
    expect(planDayName({ ...own, title: "4×2 km" })).toBe("4×2 km");
  });

  it("planDayOwnText: only text that is not the catalog's or the generator's", () => {
    const row = day("P4", "5×2 km", 14);
    expect(planDayOwnText(row)).toBeNull();
    expect(planDayOwnText({ ...row, description: "  " })).toBeNull();
    expect(planDayOwnText({ ...row, description: getUnit("P4")!.description })).toBeNull();
    expect(planDayOwnText({ ...row, description: `Rozgrzewka 2 km, 5×2 km. ${getUnit("P4")!.description}` })).toBeNull();
    expect(planDayOwnText({ ...row, description: "6×1 km" })).toBe("6×1 km");
    expect(planDayOwnText({ ...row, race_id: "r1", description: "Start A: 10 km." })).toBeNull();
  });

  it("start: nazwa startu, bez katalogu", () => {
    expect(planDayHeadline(day(null, "Bieg Niepodległości", 10, "race-1"), "Bieg Niepodległości 10 km")).toEqual({
      text: "Bieg Niepodległości 10 km",
      km: 10,
      catalog: null,
    });
  });
});

describe("planDayLine (#2196)", () => {
  const day = (code: string | null, title: string | null, km: number, raceId: string | null = null) => ({
    race_id: raceId,
    catalog_unit_id: code ? catalogUnitId(code) : null,
    title,
    planned_distance_m: km * 1000,
  });

  it("scaled title as is; km added only when the text lacks them", () => {
    expect(planDayLine(day("D1", "11 km spokojnie", 11))).toBe("11 km spokojnie");
    expect(planDayLine(day("P1", "15 min ciągiem", 9))).toBe("15 min ciągiem · 9 km");
  });

  it("day added by hand: km and the catalog name", () => {
    expect(planDayLine(day("D1", "Wybieganie 16–18 km", 12.5))).toBe("12,5 km · Wybieganie 16–18 km");
    expect(planDayLine(day("D1", null, 0))).toBe("Wybieganie 16–18 km");
  });

  it("race: its name once, no repeated km", () => {
    expect(planDayLine(day(null, "Bieg Niepodległości", 10, "race-1"), "Bieg Niepodległości 10 km")).toBe("Bieg Niepodległości 10 km");
  });
});
