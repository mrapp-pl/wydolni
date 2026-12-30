import { describe, expect, it } from "vitest";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import { prepareImport, type ParsedActivity } from "@wydolni/core/activity-model";
import { createActivitiesRepo, loadActivityDetail, loadActivityList, toLoadActivity } from "./activities";
import { LOCAL_USER_ID } from "./index";
import { withRemote } from "./remote";
import { memoryStore } from "./store";
import { supabaseRemote } from "./supabase";
import { fakeSupabase } from "./testing/fake-supabase";

const ME = "11111111-1111-4111-8111-111111111111";

function setup() {
  let seq = 0;
  let tick = 0;
  const store = memoryStore();
  const repo = createActivitiesRepo(store, {
    now: () => new Date(Date.UTC(2026, 10, 2, 12, 0, tick++)),
    newId: () => `id-${String(seq++).padStart(3, "0")}`,
  });
  return { store, repo };
}

function parsed(startedAt: string): ParsedActivity {
  return {
    format: "gpx",
    sport: "run",
    title: "Bieg testowy",
    startedAt,
    samples: syntheticSamples([{ durationS: 1800, speed: 3.5, hr: [140, 150] }]),
    laps: [],
    device: {},
  };
}

describe("createActivitiesRepo", () => {
  it("finds the workouts a lost connection left without their samples", async () => {
    const { repo } = setup();
    await repo.addManual({ started_at: "2026-11-03T06:00:00Z", local_date: "2026-11-03" });
    await repo.addImported(prepareImport(parsed("2026-11-01T06:00:00.000Z")));
    const { activity, stream } = await repo.addImported(prepareImport(parsed("2026-11-02T06:00:00.000Z")));
    expect(await repo.unfinishedImports()).toEqual([]);
    await repo.streams.remove(stream.id);
    expect((await repo.unfinishedImports()).map((a) => a.id)).toEqual([activity.id]);
  });

  it("completes an unfinished import in place, also when repeated, and keeps what the user has added", async () => {
    const { repo } = setup();
    const { activity, stream } = await repo.addImported(prepareImport(parsed("2026-11-02T06:00:00.000Z")));
    await repo.streams.remove(stream.id);
    await repo.update(activity.id, { title: "Moja nazwa", notes: "wiatr" });
    const data = { ...prepareImport(parsed("2026-11-02T06:00:02.000Z")), title: "Z pliku", rpe: 6 };
    await repo.completeImport(activity.id, data);
    await repo.completeImport(activity.id, data);
    expect(await repo.list()).toMatchObject([{ id: activity.id, source: activity.source, started_at: data.startedAt, title: "Moja nazwa", notes: "wiatr", rpe: 6 }]);
    expect(await repo.streams.list()).toHaveLength(1);
    // removed by the user meanwhile: saved as a new workout
    await repo.remove(activity.id);
    expect((await repo.completeImport(activity.id, data)).activity.id).not.toBe(activity.id);
  });

  it("merges an unfinished import into the whole copy: only blanks are filled", async () => {
    const { repo } = setup();
    const { activity: half } = await repo.addImported(prepareImport(parsed("2026-11-02T06:00:00.000Z")));
    const { activity: whole } = await repo.addImported(prepareImport(parsed("2026-11-02T06:00:02.000Z")));
    await repo.update(half.id, { title: "Z połówki", notes: "wiatr" });
    await repo.update(whole.id, { title: "Cały" });
    await repo.mergeUnfinished(half.id, whole.id);
    expect(await repo.list()).toMatchObject([{ id: whole.id, title: "Cały", notes: "wiatr" }]);
    await repo.mergeUnfinished(whole.id, whole.id);
    expect(await repo.list()).toHaveLength(1);
  });

  it("a second try after a lost connection replaces only the half-saved copy of that workout", async () => {
    const { repo } = setup();
    const long = prepareImport(parsed("2026-11-01T06:00:00.000Z"));
    const other = { ...long, totals: { ...long.totals, distanceM: 1000 } };
    const { activity: kept } = await repo.addImported(other);
    const { activity: half } = await repo.addImported(long);
    const { activity: saved } = await repo.addImportedAgain(long);
    expect((await repo.list()).map((a) => a.id).sort()).toEqual([kept.id, saved.id].sort());
    expect(await repo.getStream(half.id)).toBeNull();
    expect(await repo.getStream(saved.id)).not.toBeNull();
  });

  it("wpis ręczny z domyślnymi polami i właścicielem lokalnym", async () => {
    const { repo } = setup();
    const a = await repo.addManual({
      started_at: "2026-11-02T06:30:00.000Z",
      local_date: "2026-11-02",
      duration_s: 3000,
      distance_m: 10_000,
      rpe: 6,
      catalog_unit_code: "P3",
    });
    expect(a).toMatchObject({
      user_id: LOCAL_USER_ID,
      source: "manual",
      sport: "run",
      distance_m: 10_000,
      catalog_unit_code: "P3",
      catalog_unit_id: null,
      avg_hr: null,
    });
    expect(a.id).toBe("id-000");
  });

  it("getStreams: one read for several activities; one without a stream is missing", async () => {
    const { repo } = setup();
    const a = await repo.addImported(prepareImport(parsed("2026-11-01T06:00:00.000Z")));
    const b = await repo.addImported(prepareImport(parsed("2026-11-03T06:00:00.000Z")));
    await repo.addImported(prepareImport(parsed("2026-11-05T06:00:00.000Z")));
    const found = await repo.getStreams([a.activity.id, b.activity.id, "unknown"]);
    expect([...found.keys()].sort()).toEqual([a.activity.id, b.activity.id].sort());
    expect(found.get(b.activity.id)).toEqual(b.stream);
    expect((await repo.getStreams([])).size).toBe(0);
  });

  it("import: aktywność + strumień zredukowany, bez pliku źródłowego", async () => {
    const { repo, store } = setup();
    const { activity, stream } = await repo.addImported(prepareImport(parsed("2026-11-01T23:15:00.000Z")));
    expect(activity).toMatchObject({ source: "gpx", local_date: "2026-11-02", duration_s: 1800, title: "Bieg testowy" });
    expect(activity.distance_m! / 6300).toBeCloseTo(1, 2);
    expect(stream).toMatchObject({
      activity_id: activity.id,
      format: "json",
      source_format: "gpx",
      has_gps: true,
      has_hr: true,
      step_s: 5,
      privacy_zone_pending: true,
    });
    expect(stream.samples.length).toBeLessThan(400);
    expect(stream.route_endpoints?.start).toEqual({ lat: 52.2, lon: 21 });
    expect(await repo.getStream(activity.id)).toEqual(stream);
    // w magazynie nie ma surowego pliku — tylko dwie kolekcje
    expect(await store.getItem("wydolni:v1:activities")).not.toBeNull();
    expect(await store.getItem("wydolni:v1:activity_streams")).not.toBeNull();
  });

  it("lista od najnowszej, duplikat importu wykrywany ±60 s", async () => {
    const { repo } = setup();
    await repo.addImported(prepareImport(parsed("2026-11-01T06:00:00.000Z")));
    await repo.addManual({ started_at: "2026-11-02T06:00:00.000Z", local_date: "2026-11-02" });
    await repo.addImported(prepareImport(parsed("2026-10-30T06:00:00.000Z")));
    expect((await repo.list()).map((a) => a.local_date)).toEqual(["2026-11-02", "2026-11-01", "2026-10-30"]);
    expect(await repo.findDuplicate("2026-11-01T06:00:40.000Z")).not.toBeNull();
    expect(await repo.findDuplicate("2026-11-01T06:02:00.000Z")).toBeNull();
    const again = await repo.importActivity(prepareImport(parsed("2026-11-01T06:00:10.000Z")));
    expect(again.status).toBe("duplicate");
    const fresh = await repo.importActivity(prepareImport(parsed("2026-11-05T06:00:00.000Z")));
    expect(fresh.status).toBe("added");
    // wpis ręczny nie blokuje importu pliku
    expect(await repo.findDuplicate("2026-11-02T06:00:00.000Z")).toBeNull();
  });

  it("ocena wysiłku i nazwa z zegarka trafiają do wiersza; ponowny import nie zmienia tego, co wpisał użytkownik", async () => {
    const { repo } = setup();
    const file = prepareImport({ ...parsed("2026-11-01T06:00:00.000Z"), format: "fit", title: "Podbiegi", rpe: 7 });
    const { activity } = await repo.addImported(file);
    expect(activity).toMatchObject({ source: "fit", title: "Podbiegi", rpe: 7 });

    await repo.update(activity.id, { rpe: 4, title: "Mój tytuł" });
    const again = await repo.importActivity(file);
    expect(again.status).toBe("duplicate");
    expect(again.activity).toMatchObject({ id: activity.id, rpe: 4, title: "Mój tytuł" });
    await repo.update(activity.id, { rpe: null });
    await repo.importActivity(file);
    expect(await repo.list()).toHaveLength(1);
    expect((await repo.get(activity.id))!.rpe).toBeNull();
  });

  it("plik bez oceny → rpe null", async () => {
    const { repo } = setup();
    const { activity } = await repo.addImported(prepareImport(parsed("2026-11-01T06:00:00.000Z")));
    expect(activity.rpe).toBeNull();
  });

  it("zmiana jednostki i notatki, usunięcie razem ze strumieniem", async () => {
    const { repo } = setup();
    const { activity } = await repo.addImported(prepareImport(parsed("2026-11-01T06:00:00.000Z")));
    const updated = await repo.update(activity.id, { catalog_unit_code: "V2", notes: "Mocno" });
    expect(updated).toMatchObject({ catalog_unit_code: "V2", notes: "Mocno" });
    expect(updated.updated_at).not.toBeNull();
    await repo.remove(activity.id);
    expect(await repo.get(activity.id)).toBeNull();
    expect(await repo.getStream(activity.id)).toBeNull();
    expect(await repo.streams.list()).toEqual([]);
  });

  it("cofnięcie usunięcia przywraca aktywność i strumień z tą samą treścią", async () => {
    const { repo } = setup();
    const { activity, stream } = await repo.addImported(prepareImport(parsed("2026-11-01T06:00:00.000Z")));
    const edited = await repo.update(activity.id, { catalog_unit_code: "V2", notes: "Mocno", shoe_id: "buty-1" });
    await repo.remove(activity.id);
    expect(await repo.list()).toEqual([]);
    const restored = await repo.restore(edited, stream);
    expect(restored.activity.id).not.toBe(activity.id);
    expect(restored.activity).toMatchObject({ started_at: edited.started_at, local_date: edited.local_date, title: edited.title, distance_m: edited.distance_m, duration_s: edited.duration_s, catalog_unit_code: "V2", notes: "Mocno", shoe_id: "buty-1" });
    const detail = await repo.getStream(restored.activity.id);
    expect(detail?.samples).toEqual(stream.samples);
    expect(detail?.laps).toEqual(stream.laps);
    expect(await repo.list()).toHaveLength(1);
    expect(await repo.streams.list()).toHaveLength(1);
  });

  it("brings a deleted run back on an account, with its recording under the id of the new row", async () => {
    const fake = fakeSupabase({ userId: ME });
    const repo = createActivitiesRepo(withRemote(memoryStore(), supabaseRemote(fake.client)));
    const { activity } = await repo.addImported(prepareImport(parsed("2026-11-01T06:00:00.000Z")));
    const stream = await repo.getStream(activity.id);
    await repo.remove(activity.id);
    const restored = await repo.restore(activity, stream);
    expect(await repo.list()).toHaveLength(1);
    expect((await repo.getStream(restored.activity.id))?.samples).toEqual(stream!.samples);
    expect(fake.rows("activity_streams").at(-1)?.storage_path).toBe(`${ME}/${restored.activity.id}/stream.json`);
  });

  it.each(["the recording and the clean-up fail", "the row is saved but the answer is lost"])("a second undo saves the run once: %s", async (failure) => {
    const fake = fakeSupabase({ userId: ME });
    let armed = false;
    let down = false;
    const client = new Proxy(fake.client, {
      get(target, key, receiver) {
        if (key !== "from") return Reflect.get(target, key, receiver);
        return (table: string) => {
          if (down) throw new Error("Failed to fetch");
          const query = target.from(table as "activities");
          if (!armed || table !== "activities") return query;
          return new Proxy(query, {
            get(q, method) {
              const value: unknown = Reflect.get(q, method);
              if (method !== "insert" || typeof value !== "function") return typeof value === "function" ? value.bind(q) : value;
              return (row: never) => {
                down = true;
                if (failure.startsWith("the recording")) return q.insert(row);
                return { select: () => ({ single: async () => (await q.insert(row).select("*").single(), Promise.reject(new Error("Failed to fetch"))) }) };
              };
            },
          });
        };
      },
    });
    const repo = createActivitiesRepo(withRemote(memoryStore(), supabaseRemote(client)));
    const data = prepareImport(parsed("2026-11-01T06:00:00.000Z"));
    const { activity: other } = await repo.addImported(data);
    const { activity } = await repo.addImported(data);
    const stream = await repo.getStream(activity.id);
    await repo.remove(activity.id);
    armed = true;
    await expect(repo.restore(activity, stream)).rejects.toThrow();
    expect(fake.rows("activities")).toHaveLength(2);
    armed = false;
    down = false;
    const { activity: restored } = await repo.restore(activity, stream);
    expect((await repo.list()).map((a) => a.id).sort()).toEqual([other.id, restored.id].sort());
    expect(await repo.getStream(other.id)).not.toBeNull();
    expect(await repo.getStream(restored.id)).not.toBeNull();
  });

  it("cofnięcie usunięcia ręcznego wpisu (bez strumienia)", async () => {
    const { repo } = setup();
    const manual = await repo.addManual({ started_at: "2026-11-03T06:00:00.000Z", local_date: "2026-11-03", distance_m: 5000, duration_s: 1500 });
    await repo.remove(manual.id);
    const restored = await repo.restore(manual, null);
    expect(restored.stream).toBeNull();
    expect(restored.activity).toMatchObject({ distance_m: 5000, duration_s: 1500, source: "manual" });
    expect(await repo.list()).toHaveLength(1);
  });

  it("eksport i wyczyszczenie dziennika", async () => {
    const { repo } = setup();
    await repo.addImported(prepareImport(parsed("2026-11-01T06:00:00.000Z")));
    const exported = await repo.exportAll();
    expect(exported.activities).toHaveLength(1);
    expect(exported.activity_streams).toHaveLength(1);
    await repo.clear();
    expect(await repo.list()).toEqual([]);
    expect(await repo.streams.list()).toEqual([]);
  });
});

describe("importSource", () => {
  it("TCX zapisujemy jako źródło gpx (enum data_source bez migracji), FIT i GPX bez zmian", async () => {
    const { importSource } = await import("./activities");
    expect([importSource("tcx"), importSource("gpx"), importSource("fit")]).toEqual(["gpx", "gpx", "fit"]);
  });
});

describe("loadActivityDetail", () => {
  it("brak aktywności to activity: null, nie błąd", async () => {
    const { repo } = setup();
    expect(await loadActivityDetail(repo, "nie-ma")).toEqual({ activity: null, stream: null });
  });

  it("zwraca null, gdy odczyt zawodzi", async () => {
    const { repo } = setup();
    const broken = { get: () => Promise.reject(new Error("boom")), getStream: repo.getStream };
    expect(await loadActivityDetail(broken, "x")).toBeNull();
  });
});

describe("loadActivityList", () => {
  it("pusty magazyn to pusta lista, nie błąd", async () => {
    const { repo } = setup();
    expect(await loadActivityList(repo)).toEqual([]);
  });

  it("zwraca null, gdy odczyt zawodzi, a po naprawie kolejny odczyt się udaje", async () => {
    let fail = true;
    const flaky = { list: () => (fail ? Promise.reject(new Error("boom")) : Promise.resolve([])) };
    expect(await loadActivityList(flaky)).toBeNull();
    fail = false;
    expect(await loadActivityList(flaky)).toEqual([]);
  });
});

describe("toLoadActivity", () => {
  it("maps an activity row to the training-load input", () => {
    expect(toLoadActivity({ local_date: "2026-12-01", duration_s: 3600, rpe: 6, sport: "run", catalog_unit_code: "easy", avg_hr: 142 })).toEqual({
      date: "2026-12-01",
      durationS: 3600,
      rpe: 6,
      sport: "run",
      unitCode: "easy",
      avgHr: 142,
    });
  });

  it("treats a missing duration as 0 and keeps a missing RPE as null", () => {
    const a = toLoadActivity({ local_date: "2026-12-01", duration_s: null, rpe: null, sport: "ride", catalog_unit_code: null, avg_hr: null });
    expect(a.durationS).toBe(0);
    expect(a.rpe).toBeNull();
  });
});

describe("addSummary (Polar Flow export, #2150)", () => {
  const session = {
    externalId: "polar:2026-12-01T06:00:00.000Z",
    sport: "run" as const,
    startIso: "2026-12-01T06:00:00.000Z",
    day: "2026-12-01",
    durationS: 3013,
    distanceM: 10012,
    avgHr: 151,
    maxHr: 172,
    title: "Poranny bieg",
  };

  it("saves a summary row with the existing `health` source and no stream; a second save is a no-op", async () => {
    const repo = createActivitiesRepo(memoryStore());
    const a = await repo.addSummary(session);
    expect(a).toMatchObject({ source: "health", external_id: session.externalId, sport: "run", duration_s: 3013, elapsed_s: 3013, distance_m: 10012, avg_hr: 151, max_hr: 172, local_date: "2026-12-01", title: "Poranny bieg" });
    expect(await repo.getStream(a.id)).toBeNull();
    const again = await repo.addSummary(session);
    expect(again.id).toBe(a.id);
    expect(await repo.list()).toHaveLength(1);
  });
});
