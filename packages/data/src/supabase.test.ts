import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { addDays } from "@wydolni/core/local-day";
import { exportAllData, LOCAL_COLLECTIONS } from "./account";
import { RECORDED_DOCUMENTS } from "@wydolni/core/legal-documents";
import {
  consentHash,
  currentConsents,
  deleteAccount,
  onboardingComplete,
  pendingAcceptances,
  recordAcceptances,
  recordConsent,
} from "./account-remote";
import { createActivitiesRepo } from "./activities";
import { localCollection, type BaseRow } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { MIGRATION_PLAN } from "./migrate";
import { hasCollection, optionalCollection } from "./optional";
import { catalogUnitId } from "./plan";
import { createProfileRepo } from "./profile";
import { withRemote } from "./remote";
import { memoryStore } from "./store";
import { DEVICE_ONLY_COLLECTIONS, supabaseBackend, supabaseCollection, supabaseRemote, TABLE_SPECS, type WydolniClient } from "./supabase";
import { fakeSupabase, seedProfile } from "./testing/fake-supabase";
import { createWellnessRepo } from "./wellness";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

interface Note extends BaseRow {
  user_id: string;
  day: string;
  weight_kg: number | null;
}

describe("rejestr tabel konta (zapadka)", () => {
  it("każda kolekcja trybu lokalnego ma tabelę na koncie albo jest świadomie tylko w urządzeniu", () => {
    const known = new Set<string>([...Object.keys(TABLE_SPECS), ...DEVICE_ONLY_COLLECTIONS]);
    expect(LOCAL_COLLECTIONS.map((c) => c.name).filter((name) => !known.has(name))).toEqual([]);
  });

  it("każda tabela konta (poza profilem) jest w planie przenoszenia danych z urządzenia", () => {
    const planned = new Set(MIGRATION_PLAN.map((step) => step.name));
    expect(Object.keys(TABLE_SPECS).filter((name) => name !== "profiles" && !planned.has(name))).toEqual([]);
    expect([...planned].filter((name) => !(name in TABLE_SPECS))).toEqual([]);
  });
});

describe("supabaseCollection", () => {
  it("zapis: id i created_at od serwera, LOCAL_USER_ID ↔ auth.uid() w obie strony", async () => {
    const fake = fakeSupabase({ userId: ME });
    const days = supabaseCollection<Note>(fake.client, "wellness_days");
    const saved = await days.insert({ user_id: LOCAL_USER_ID, day: "2026-11-02", weight_kg: 70.4 });

    expect(saved.id).not.toBe(LOCAL_USER_ID);
    expect(saved.user_id).toBe(LOCAL_USER_ID);
    expect(fake.rows("wellness_days")[0]).toMatchObject({ user_id: ME, day: "2026-11-02", weight_kg: 70.4 });
    expect(await days.get(saved.id)).toEqual(saved);
  });

  it("listIn reads only the asked rows, own rows only, in parts and in list order", async () => {
    const fake = fakeSupabase({ userId: ME });
    const days = supabaseCollection<Note>(fake.client, "wellness_days");
    const all: string[] = [];
    for (let i = 0; i < 45; i++) {
      const day = `2026-${String(1 + Math.floor(i / 28)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`;
      await days.insert({ user_id: LOCAL_USER_ID, day, weight_kg: 70 });
      all.push(day);
    }
    fake.rows("wellness_days").push({ id: "x", created_at: "2026-11-01T00:00:00Z", user_id: OTHER, day: all[0] });
    const asked = all.slice(0, 42);
    const got = await days.listIn("day", [...asked].reverse());
    expect(got.map((d) => d.day)).toEqual(asked);
    expect(got.every((d) => d.user_id === LOCAL_USER_ID)).toBe(true);
    expect(await days.listIn("day", [])).toEqual([]);
  });

  it("czyta tylko własne wiersze (także gdy RLS pokazałby więcej, np. trenerowi)", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("wellness_days").push({ id: "x", created_at: "2026-11-01T00:00:00Z", user_id: OTHER, day: "2026-11-01" });
    const days = supabaseCollection<Note>(fake.client, "wellness_days");
    await days.insert({ user_id: LOCAL_USER_ID, day: "2026-11-02", weight_kg: null });
    expect((await days.list()).map((d) => d.day)).toEqual(["2026-11-02"]);
    expect(await days.get("x")).toBeNull();
  });

  it("czyta całą tabelę stronami i sortuje po [created_at, id]", async () => {
    const fake = fakeSupabase({ userId: ME });
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { pageSize: 2 });
    for (let i = 1; i <= 5; i++) await days.insert({ user_id: LOCAL_USER_ID, day: `2026-11-0${i}`, weight_kg: 70 });
    expect((await days.list()).map((d) => d.day)).toEqual(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"]);
    expect(await days.list((d) => d.day > "2026-11-03")).toHaveLength(2);
  });

  it("update, remove i clear dotyczą tylko własnych wierszy; brak rekordu = błąd jak lokalnie", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("wellness_days").push({ id: "x", created_at: "2026-11-01T00:00:00Z", user_id: OTHER, day: "2026-11-01" });
    const days = supabaseCollection<Note>(fake.client, "wellness_days");
    const a = await days.insert({ user_id: LOCAL_USER_ID, day: "2026-11-02", weight_kg: 70 });
    expect((await days.update(a.id, { weight_kg: 69.8 })).weight_kg).toBe(69.8);
    await expect(days.update("x", { weight_kg: 1 })).rejects.toThrow(/Nie ma rekordu/);
    await days.remove(a.id);
    await days.insert({ user_id: LOCAL_USER_ID, day: "2026-11-03", weight_kg: 70 });
    await days.clear();
    expect(await days.list()).toEqual([]);
    expect(fake.rows("wellness_days").map((r) => r.id)).toEqual(["x"]);
  });

  it("cache odczytu jest czyszczony przez zapis", async () => {
    let clock = 0;
    const fake = fakeSupabase({ userId: ME });
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { cacheMs: 1000, now: () => clock });
    expect(await days.list()).toEqual([]);
    await days.insert({ user_id: LOCAL_USER_ID, day: "2026-11-02", weight_kg: 70 });
    expect(await days.list()).toHaveLength(1);
    fake.rows("wellness_days").push({ id: "y", created_at: "2026-11-09T00:00:00Z", user_id: ME, day: "2026-11-09" });
    expect(await days.list()).toHaveLength(1);
    clock = 5000;
    expect(await days.list()).toHaveLength(2);
  });

  const dayRow = (i: number, userId = ME) => ({
    id: `d${String(i).padStart(5, "0")}`,
    created_at: "2026-11-01T00:00:00Z",
    user_id: userId,
    day: `day-${i}`,
    weight_kg: i,
  });

  it("reads past the 1000-row limit of one answer, so a long history is never cut", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("wellness_days").push(...Array.from({ length: 2300 }, (_, i) => dayRow(i)));
    const days = supabaseCollection<Note>(fake.client, "wellness_days");
    const all = await days.list();
    expect(all).toHaveLength(2300);
    expect(new Set(all.map((d) => d.id)).size).toBe(2300);
    expect(await days.exportAll()).toHaveLength(2300);
  });

  it("listIn asks the database only for matching own rows: in parts, each value once, all pages", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("wellness_days").push(...Array.from({ length: 300 }, (_, i) => dayRow(i)), { ...dayRow(900, OTHER), day: "day-5" });
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { pageSize: 40 });
    const wanted = Array.from({ length: 250 }, (_, i) => `day-${249 - i}`);
    const found = await days.listIn("day", [...wanted, "day-5", "none"]);
    expect(found.map((d) => d.id)).toEqual(Array.from({ length: 250 }, (_, i) => dayRow(i).id));
    expect(fake.reads.every((r) => r.columns.includes("user_id") && r.columns.includes("day"))).toBe(true);
    fake.reads.length = 0;
    expect(await days.listIn("day", [])).toEqual([]);
    expect(fake.reads).toEqual([]);
  });

  it("column reads one column of every own row, past the 1000-row cut and whatever the page size of the table", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("wellness_days").push(...Array.from({ length: 2300 }, (_, i) => dayRow(i)), { ...dayRow(5000, OTHER), id: "x" });
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { pageSize: 40 });
    const found = await days.column("day");
    expect(new Set(found).size).toBe(2300);
    expect(found).not.toContain("day-5000");
    expect(fake.reads).toHaveLength(3);
  });

  it("insertMany and removeIn write many rows; a refused part saves none of its rows", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("wellness_days").push({ ...dayRow(1, OTHER), id: "x" });
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { cacheMs: 1000 });
    await days.list();
    await days.insertMany(Array.from({ length: 1200 }, (_, i) => ({ user_id: LOCAL_USER_ID, day: `day-${i}`, weight_kg: i })));
    expect(await days.list()).toHaveLength(1200);
    const again = ["new", "day-7"].map((day) => ({ user_id: LOCAL_USER_ID, day, weight_kg: 1 }));
    await expect(days.insertMany(again)).rejects.toMatchObject({ code: "23505" });
    expect(await days.listIn("day", ["new"])).toEqual([]);
    await days.removeIn("day", Array.from({ length: 1199 }, (_, i) => `day-${i}`));
    expect((await days.list()).map((d) => d.day)).toEqual(["day-1199"]);
    expect(fake.rows("wellness_days").some((r) => r.id === "x")).toBe(true);
  });

  it("removeSeen removes only own rows that did not change since they were read, and names the others", async () => {
    const fake = fakeSupabase({ userId: ME });
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { cacheMs: 1000 });
    await days.insertMany(Array.from({ length: 250 }, (_, i) => ({ user_id: LOCAL_USER_ID, day: `day-${i}`, weight_kg: i })));
    const seen = await days.list();
    const changed = fake.rows("wellness_days").find((r) => r.day === "day-120")!;
    Object.assign(changed, { weight_kg: 1, updated_at: "2027-01-01T00:00:00.000Z" });
    fake.rows("wellness_days").push({ ...dayRow(1, OTHER), id: "x", updated_at: seen[0]!.updated_at });
    expect(await days.removeSeen([...seen, { ...seen[0]!, id: "x" }])).toEqual([changed.id, "x"]);
    expect((await days.list()).map((d) => d.day)).toEqual(["day-120"]);
    expect(fake.rows("wellness_days").some((r) => r.id === "x")).toBe(true);
  });

  it("removeSeen keeps the address of each request short, also when every row has its own version", async () => {
    const lengths: number[] = [];
    const client = createClient("https://project.example.com", "key", {
      global: {
        fetch: async (url) => {
          lengths.push(String(url).length);
          return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
        },
      },
    });
    const signedIn = Object.assign(Object.create(client) as WydolniClient, { auth: fakeSupabase({ userId: ME }).client.auth });
    const own = supabaseCollection<Note>(signedIn, "wellness_days");
    const rows = Array.from({ length: 130 }, (_, i) => ({ id: `22222222-2222-4222-8222-${String(i).padStart(12, "0")}`, created_at: "", updated_at: `2026-12-01T10:00:00.${String(i).padStart(6, "0")}+00:00` }) as Note);
    await own.removeSeen(rows);
    expect(lengths).toHaveLength(3);
    expect(Math.max(...lengths)).toBeLessThan(5000);
  });

  it("reads started at the same time share one request (whole table and single row)", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("wellness_days").push(dayRow(1));
    const days = supabaseCollection<Note>(fake.client, "wellness_days");
    const [a, b] = await Promise.all([days.list(), days.list((d) => d.day === "day-1")]);
    expect(a).toEqual(b);
    expect(fake.reads).toHaveLength(1);
    const rows = await Promise.all([days.get("d00001"), days.get("d00001"), days.get("other")]);
    expect(rows.map((r) => r?.day)).toEqual(["day-1", "day-1", undefined]);
    expect(fake.reads).toHaveLength(3);
    // Without a cache time nothing is kept once the read is over.
    await days.list();
    await days.get("d00001");
    expect(fake.reads).toHaveLength(5);
  });

  it("a read in progress during a write is neither kept nor shared with later readers", async () => {
    const fake = fakeSupabase({ userId: ME });
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { cacheMs: 1000, now: () => 0 });
    const before = days.list();
    const write = days.insert({ user_id: LOCAL_USER_ID, day: "2026-11-02", weight_kg: 70 });
    await Promise.all([before, write]);
    expect(await days.list()).toHaveLength(1);
  });

  it("a failed read is not kept: everyone waiting gets the error, the next caller asks again", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("wellness_days").push(dayRow(1));
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { cacheMs: 1000 });
    fake.failNextRead("wellness_days");
    const failed = await Promise.allSettled([days.list(), days.list()]);
    expect(failed.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect(await days.list()).toHaveLength(1);
    fake.failNextRead("wellness_days");
    const rows = await Promise.allSettled([days.get("d00001"), days.get("d00001")]);
    expect(rows.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect(await days.get("d00001")).not.toBeNull();
  });

  it("kept and shared reads never cross a sign-out or a change of user", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("wellness_days").push(dayRow(1), { ...dayRow(2, OTHER), id: "d00001" });
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { cacheMs: 60_000, now: () => 0 });
    expect((await days.list()).map((d) => d.day)).toEqual(["day-1"]);
    const mine = days.list();
    const mineRow = days.get("d00001");
    fake.setUser(OTHER);
    const [theirs, theirRow] = await Promise.all([days.list(), days.get("d00001")]);
    expect(theirs.map((d) => d.day)).toEqual(["day-2"]);
    expect(theirRow?.day).toBe("day-2");
    await Promise.allSettled([mine, mineRow]);
    expect((await days.list()).map((d) => d.day)).toEqual(["day-2"]);
    fake.setUser(null);
    await expect(days.list()).rejects.toThrow(/brak sesji/);
    await expect(days.get("d00001")).rejects.toThrow(/brak sesji/);
  });

  it("one workout's stream is read by its id, and removing workouts never downloads streams", async () => {
    const fake = fakeSupabase({ userId: ME });
    const repo = createActivitiesRepo(withRemote(memoryStore(), supabaseRemote(fake.client)));
    const ids = ["a1", "a2", "a3"];
    fake.rows("activities").push(...ids.map((id) => ({ id, user_id: ME, created_at: "2026-11-01T00:00:00Z", started_at: "2026-11-01T00:00:00Z" })));
    fake.rows("activity_streams").push(...ids.map((id) => ({ id: `s-${id}`, activity_id: id, user_id: ME, created_at: "2026-11-01T00:00:00Z" })));
    expect((await repo.getStream("a2"))?.id).toBe("s-a2");
    expect(await repo.getStream("none")).toBeNull();
    expect(fake.reads.filter((r) => r.table === "activity_streams").every((r) => r.columns.includes("activity_id"))).toBe(true);
    fake.reads.length = 0;
    await repo.remove("a1");
    await repo.removeMany(["a2"]);
    expect(fake.reads).toEqual([]);
    expect(fake.rows("activities").map((r) => r.id)).toEqual(["a3"]);
    expect(fake.rows("activity_streams").map((r) => r.id)).toEqual(["s-a3"]);
  });

  it("a saved stream comes back whole although the database does not echo its samples", async () => {
    const fake = fakeSupabase({ userId: ME });
    const streams = supabaseCollection<BaseRow & { user_id: string; activity_id: string; storage_path: string; samples: number[] }>(fake.client, "activity_streams");
    const saved = await streams.insert({ user_id: LOCAL_USER_ID, activity_id: "a1", storage_path: `${LOCAL_USER_ID}/a1/stream.json`, samples: [1, 2, 3] });
    expect(await streams.get(saved.id)).toEqual(saved);
    expect(saved).toMatchObject({ user_id: LOCAL_USER_ID, activity_id: "a1", samples: [1, 2, 3] });
  });


  it("listBetween fetches only the asked days, page by page, and leaves out other people's rows", async () => {
    const fake = fakeSupabase({ userId: ME });
    // Five years of history, one row a day.
    for (let i = 0; i < 1826; i++) {
      const day = addDays("2021-12-01", i);
      fake.rows("wellness_days").push({ id: `r${String(i).padStart(4, "0")}`, created_at: `${day}T06:00:00Z`, user_id: ME, day, weight_kg: 70 });
    }
    fake.rows("wellness_days").push({ id: "x", created_at: "2026-11-05T00:00:00Z", user_id: OTHER, day: "2026-11-05" });
    const read = vi.spyOn(fake.client, "from");
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { pageSize: 20 });
    const month = await days.listBetween("day", "2026-11-01", "2026-11-30");
    expect(month).toHaveLength(30);
    expect([month[0]!.day, month[29]!.day]).toEqual(["2026-11-01", "2026-11-30"]);
    expect(month.every((d) => d.user_id === LOCAL_USER_ID)).toBe(true);
    // 30 rows in pages of 20 = two requests, not the 92 of the whole history.
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("listBetween shares a fresh read that covers the days, and a write clears it", async () => {
    let clock = 0;
    const fake = fakeSupabase({ userId: ME });
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { cacheMs: 1000, now: () => clock });
    const saved = await days.insert({ user_id: LOCAL_USER_ID, day: "2026-11-02", weight_kg: 70 });
    const read = vi.spyOn(fake.client, "from");
    const [month, day] = await Promise.all([days.listBetween("day", "2026-11-01", "2026-11-30"), days.listBetween("day", "2026-11-02", "2026-11-02")]);
    expect([month.length, day.length]).toEqual([1, 1]);
    expect(read).toHaveBeenCalledTimes(1);
    await days.update(saved.id, { weight_kg: 71 });
    expect((await days.listBetween("day", "2026-11-02", "2026-11-02"))[0]!.weight_kg).toBe(71);
    read.mockClear();
    await days.listBetween("day", "2026-10-01", "2026-11-30");
    clock = 5000;
    await days.listBetween("day", "2026-11-02", "2026-11-02");
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("an end that limits nothing is not sent: the database has no year 0 (imports and exports read everything this way)", async () => {
    const fake = fakeSupabase({ userId: ME });
    for (const day of ["1998-05-01", "2026-11-02", "2031-01-01"]) fake.rows("wellness_days").push({ id: day, created_at: `${day}T06:00:00Z`, user_id: ME, day, weight_kg: 70 });
    const store = withRemote(memoryStore(), supabaseRemote(fake.client));
    expect((await createWellnessRepo(store).range("0000-01-01", "9999-12-31")).map((d) => d.day)).toEqual(["1998-05-01", "2026-11-02", "2031-01-01"]);
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { cacheMs: 60_000, now: () => 0 });
    const read = async (from: string, to: string) => (await days.listBetween("day", from, to)).map((d) => d.day);
    expect(await read("0000-01-01", "2026-11-02")).toEqual(["1998-05-01", "2026-11-02"]);
    expect(await read("2026-11-02", "9999-12-31")).toEqual(["2026-11-02", "2031-01-01"]);
    // Both are inside the kept open ranges, so no third read; a range that reaches further is read again.
    fake.reads.length = 0;
    expect(await read("0000-01-01", "2020-01-01")).toEqual(["1998-05-01"]);
    expect(await read("2027-01-01", "2032-01-01")).toEqual(["2031-01-01"]);
    expect(fake.reads).toHaveLength(0);
    expect(await read("0000-01-01", "9999-12-31")).toHaveLength(3);
    expect(fake.reads).toHaveLength(1);
  });

  it("the test database refuses a day PostgreSQL refuses, in filters and in rows", async () => {
    const fake = fakeSupabase({ userId: ME });
    const query = (day: string) => fake.client.from("wellness_days").select("*").gte("day", day);
    expect((await query("0000-01-01")).error).toMatchObject({ code: "22008" });
    expect((await query("2026-02-30")).error).toMatchObject({ code: "22008" });
    expect((await query("0001-01-01")).error).toBeNull();
    const days = supabaseCollection<Note>(fake.client, "wellness_days");
    await expect(days.insert({ user_id: LOCAL_USER_ID, day: "0000-01-01", weight_kg: 70 })).rejects.toMatchObject({ code: "22008" });
  });

  it("bulk writes clear the kept day ranges too", async () => {
    const fake = fakeSupabase({ userId: ME });
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { cacheMs: 60_000, now: () => 0 });
    const november = async () => (await days.listBetween("day", "2026-11-01", "2026-11-30")).map((d) => d.day);
    expect(await november()).toEqual([]);
    await days.insertMany(["2026-11-02", "2026-11-03"].map((day) => ({ user_id: LOCAL_USER_ID, day, weight_kg: 70 })));
    expect(await november()).toHaveLength(2);
    await days.removeIn("day", ["2026-11-02"]);
    expect(await november()).toEqual(["2026-11-03"]);
  });

  it("a read that started before a write is not kept after it", async () => {
    const fake = fakeSupabase({ userId: ME });
    const days = supabaseCollection<Note>(fake.client, "wellness_days", { cacheMs: 60_000, now: () => 0 });
    const early = [days.list(), days.listBetween("day", "2026-11-01", "2026-11-30")];
    await days.insert({ user_id: LOCAL_USER_ID, day: "2026-11-02", weight_kg: 70 });
    await Promise.all(early);
    expect(await days.listBetween("day", "2026-11-01", "2026-11-30")).toHaveLength(1);
    expect(await days.list()).toHaveLength(1);
  });

  it("bez sesji i bez userId odmawia (nie zapisuje anonimowo)", async () => {
    const fake = fakeSupabase({ userId: null });
    await expect(supabaseCollection(fake.client, "shoes").list()).rejects.toThrow(/brak sesji/);
  });

  it("profil: id = auth.uid() widziane jako LOCAL_USER_ID; „insert” uzupełnia wiersz z rejestracji", async () => {
    const fake = fakeSupabase({ userId: ME });
    seedProfile(fake, ME);
    const repo = createProfileRepo(withRemote(memoryStore(), supabaseRemote(fake.client)));
    const saved = await repo.save({ heightCm: 172, userType: "both", startGoal: "race" });
    expect(saved.id).toBe(LOCAL_USER_ID);
    expect(fake.rows("profiles")).toHaveLength(1);
    expect(fake.rows("profiles")[0]).toMatchObject({ id: ME, height_cm: 172, user_type: "both", start_goal: "race" });
    expect(onboardingComplete(await repo.get())).toBe(true);
  });

  it("dziennik: kod jednostki ↔ catalog_unit_id, strumień bez pliku pod ścieżką konta", async () => {
    const fake = fakeSupabase({ userId: ME });
    const repo = createActivitiesRepo(withRemote(memoryStore(), supabaseRemote(fake.client)));
    const run = await repo.addManual({ started_at: "2026-11-02T06:00:00Z", local_date: "2026-11-02", catalog_unit_code: "P4" });
    const db = fake.rows("activities")[0]!;
    expect(db.catalog_unit_id).toBe(catalogUnitId("P4"));
    expect("catalog_unit_code" in db).toBe(false);
    expect(run.catalog_unit_code).toBe("P4");
    expect((await repo.update(run.id, { catalog_unit_code: null })).catalog_unit_code).toBeNull();

    const imported = await repo.addImported({
      format: "gpx",
      startedAt: "2026-11-03T06:00:00Z",
      localDate: "2026-11-03",
      sport: "run",
      title: "Bieg",
      totals: { durationS: 600, elapsedS: 610, distanceM: 2000, elevationGainM: null, elevationLossM: null, avgHr: null, maxHr: null, avgPower: null, avgCadence: null },
      samples: [],
      laps: [],
      stepS: 5,
      hasGps: true,
      hasHr: false,
      hasPower: false,
      endpoints: null,
    } as unknown as Parameters<typeof repo.addImported>[0]);
    expect(fake.rows("activity_streams")[0]).toMatchObject({
      storage_bucket: "activity-files",
      storage_path: `${ME}/${imported.activity.id}/stream.json`,
      user_id: ME,
    });
    expect((await repo.getStream(imported.activity.id))?.user_id).toBe(LOCAL_USER_ID);
  });
});

describe("przełączanie urządzenie ↔ konto", () => {
  it("zalogowany zapisuje na konto, wylogowany do urządzenia — te same repozytoria", async () => {
    const fake = fakeSupabase({ userId: ME });
    const device = memoryStore();
    const repo = createWellnessRepo(withRemote(device, supabaseRemote(fake.client)));

    await repo.saveDay("2026-11-02", { weight_kg: 70 });
    expect(fake.rows("wellness_days")).toHaveLength(1);
    expect(await device.getItem("wydolni:v1:wellness_days")).toBeNull();

    fake.setUser(null);
    expect(await repo.getDay("2026-11-02")).toBeNull();
    await repo.saveDay("2026-11-02", { weight_kg: 71 });
    expect(await device.getItem("wydolni:v1:wellness_days")).not.toBeNull();

    fake.setUser(ME);
    expect((await repo.getDay("2026-11-02"))?.weight_kg).toBe(70);
  });

  it("kolekcja bez tabeli zostaje w urządzeniu także po zalogowaniu", async () => {
    const fake = fakeSupabase({ userId: ME });
    const store = withRemote(memoryStore(), supabaseRemote(fake.client));
    const habits = localCollection<Note>(store, "habits_from_other_module");
    await habits.insert({ user_id: LOCAL_USER_ID, day: "2026-11-02", weight_kg: null });
    expect(fake.tables.has("habits_from_other_module")).toBe(false);
    expect(await habits.list()).toHaveLength(1);
  });

  it("na koncie kolekcje innych modułów „istnieją” zawsze (optionalCollection nie zwraca null)", async () => {
    const fake = fakeSupabase({ userId: ME });
    const store = withRemote(memoryStore(), supabaseRemote(fake.client));
    expect(await hasCollection(store, "shoes")).toBe(true);
    expect(await optionalCollection(store, "shoes")).not.toBeNull();
    fake.setUser(null);
    expect(await hasCollection(store, "shoes")).toBe(false);
  });

  it("eksport „active” po zalogowaniu bierze dane z konta; domyślny — z urządzenia", async () => {
    const fake = fakeSupabase({ userId: ME });
    const device = memoryStore();
    await createWellnessRepo(device).saveDay("2026-11-01", { weight_kg: 72 });
    const store = withRemote(device, supabaseRemote(fake.client));
    await createWellnessRepo(store).saveDay("2026-11-02", { weight_kg: 70 });

    const account = await exportAllData(store, { source: "active" });
    expect(account).toMatchObject({ mode: "account", user_id: ME });
    expect(account.collections.wellness_days.map((d) => (d as Note).day)).toEqual(["2026-11-02"]);
    const local = await exportAllData(store);
    expect(local).toMatchObject({ mode: "local", user_id: LOCAL_USER_ID });
    expect(local.collections.wellness_days.map((d) => (d as Note).day)).toEqual(["2026-11-01"]);
  });

  it("an id that is not a UUID (a mistyped address) means no such row; a dropped connection is still an error", async () => {
    const fake = fakeSupabase({ userId: ME });
    const repo = createActivitiesRepo(withRemote(memoryStore(), supabaseRemote(fake.client)));
    fake.failNextRead("activities", "22P02");
    fake.failNextRead("activity_streams", "22P02");
    expect(await repo.get("not-an-id")).toBeNull();
    expect(await repo.getStream("not-an-id")).toBeNull();
    fake.failNextRead("activities");
    await expect(repo.get("not-an-id")).rejects.toThrow(/connection lost/);
  });

  it("a malformed id also means no such row when the view is missing and the table is read instead", async () => {
    const fake = fakeSupabase({ userId: ME });
    const activities = supabaseCollection(fake.client, "activities", { userId: ME, readFrom: "activities_view" });
    fake.failNextRead("activities_view", "PGRST205");
    fake.failNextRead("activities", "22P02");
    expect(await activities.get("not-an-id")).toBeNull();
    expect(fake.reads.map((r) => r.table)).toEqual(["activities_view", "activities"]);
  });

  it("backend trzyma jedną kolekcję na tabelę i nie obsługuje nieznanych nazw", () => {
    const backend = supabaseBackend(fakeSupabase({ userId: ME }).client, ME);
    expect(backend.collection("shoes")).toBe(backend.collection("shoes"));
    expect(backend.collection("nope")).toBeNull();
    expect(backend.handles("profiles")).toBe(true);
  });
});

describe("konto: zgody i usunięcie", () => {
  const health = { purpose: "health_data" as const, version: "2026-11-02", text: "Zgadzam się na tętno, sen i wagę." };

  it("zgoda idzie przez record_consent z hashem pokazanej treści; stan = najnowszy wpis", async () => {
    const fake = fakeSupabase({ userId: ME });
    await recordConsent(fake.client, health, true, "web");
    await recordConsent(fake.client, health, false, "web");
    expect(fake.rpcCalls[0]).toEqual({
      fn: "record_consent",
      args: { p_purpose: "health_data", p_granted: true, p_document_version: "2026-11-02", p_text_hash: consentHash(health), p_channel: "web" },
    });
    expect(consentHash(health)).toMatch(/^[0-9a-f]{64}$/);
    expect(await currentConsents(fake.client)).toEqual({ health_data: false });
  });

  it("akceptacja dokumentów idzie przez record_document_acceptance z wersją i hashem; potem nic nie czeka", async () => {
    const fake = fakeSupabase({ userId: ME });
    const pending = await pendingAcceptances(fake.client);
    expect(pending.map((d) => d.id)).toEqual(["terms", "privacy_policy", "community_rules"]);
    await recordAcceptances(fake.client, pending);
    const terms = RECORDED_DOCUMENTS[0];
    expect(fake.rpcCalls[0]).toEqual({
      fn: "record_document_acceptance",
      args: { p_document: "terms", p_document_version: terms?.version, p_document_hash: terms?.sha256 },
    });
    expect(await pendingAcceptances(fake.client)).toEqual([]);
  });

  it("akceptacje innego konta nie liczą się (RLS)", async () => {
    const fake = fakeSupabase({ userId: OTHER });
    await recordAcceptances(fake.client, RECORDED_DOCUMENTS);
    fake.setUser(ME);
    expect(await pendingAcceptances(fake.client)).toHaveLength(RECORDED_DOCUMENTS.length);
  });

  it("bez sesji zapis akceptacji kończy się błędem, a nie cichym pominięciem", async () => {
    const fake = fakeSupabase({ userId: null });
    await expect(recordAcceptances(fake.client, RECORDED_DOCUMENTS)).rejects.toThrow(/legal_events/);
  });

  it("usunięcie konta woła delete_my_account z potwierdzeniem i wylogowuje", async () => {
    const fake = fakeSupabase({ userId: ME });
    seedProfile(fake, ME);
    await deleteAccount(fake.client);
    expect(fake.rpcCalls.at(-1)).toEqual({ fn: "delete_my_account", args: { p_confirm: "USUŃ" } });
    expect(fake.rows("profiles")).toEqual([]);
    expect((await fake.client.auth.getSession()).data.session).toBeNull();
  });

  it("onboarding wymaga roku z oświadczeniem 16+ i typu użytkownika", () => {
    expect(onboardingComplete(null)).toBe(false);
    expect(onboardingComplete({ birth_year: 1990, age_confirmed_at: "x", user_type: null })).toBe(false);
    expect(onboardingComplete({ birth_year: 1990, age_confirmed_at: null, user_type: "runner" })).toBe(false);
    expect(onboardingComplete({ birth_year: 1990, age_confirmed_at: "x", user_type: "lifestyle" })).toBe(true);
  });
});
