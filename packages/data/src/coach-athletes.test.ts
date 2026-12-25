import { describe, expect, it } from "vitest";
import { createActivitiesRepo } from "./activities";
import { athleteStore, COACH_NOTE_MAX_LENGTH, hasActiveAthletes, hasActivityCoach, listCoachAthletes, setCoachNote } from "./coach-athletes";
import { localCollection, type BaseRow } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { createPlanRepo } from "./plan";
import { createProfileRepo } from "./profile";
import { activeBackend } from "./remote";
import type { WydolniClient } from "./supabase";
import { createTrendsReader } from "./trends";
import { createWellnessRepo } from "./wellness";

type Row = Record<string, unknown>;
type Call = { table: string; op: string; columns?: string; filters: [string, string, unknown][]; payload?: unknown };

/**
 * Tiny PostgREST stand-in for the coach: rows are visible when `visible(table, row)` says so (the RLS the test wants),
 * filters `eq` / `in` apply, and every request is recorded to check the scoping.
 */
function fakeClient(tables: Record<string, Row[]>, visible: (table: string, row: Row) => boolean = () => true, error?: { code: string; message: string }, missing: string[] = []) {
  const calls: Call[] = [];
  const client = {
    auth: { getSession: async () => ({ data: { session: null }, error: null }) },
    from(table: string) {
      const call: Call = { table, op: "select", filters: [] };
      calls.push(call);
      let mode: "many" | "maybe" | "single" = "many";
      let window: [number, number] | null = null;
      const q = {
        select: (columns?: string) => { call.columns = columns; return q; },
        update: (payload: Row) => { call.op = "update"; call.payload = payload; return q; },
        insert: (payload: Row) => { call.op = "insert"; call.payload = payload; return q; },
        delete: () => { call.op = "delete"; return q; },
        eq: (c: string, v: unknown) => { call.filters.push(["eq", c, v]); return q; },
        in: (c: string, v: unknown[]) => { call.filters.push(["in", c, v]); return q; },
        gte: (c: string, v: string) => { call.filters.push(["gte", c, v]); return q; },
        lte: (c: string, v: string) => { call.filters.push(["lte", c, v]); return q; },
        contains: (c: string, v: unknown[]) => { call.filters.push(["cs", c, v]); return q; },
        order: () => q,
        limit: () => q,
        range: (from: number, to: number) => { window = [from, to]; return q; },
        maybeSingle: () => { mode = "maybe"; return q; },
        single: () => { mode = "single"; return q; },
        then: (f: (v: unknown) => unknown) => {
          if (error) return Promise.resolve({ data: null, error }).then(f);
          if (missing.includes(table)) return Promise.resolve({ data: null, error: { code: "PGRST205", message: "not found in the schema cache" } }).then(f);
          let rows = (tables[table] ?? []).filter((r) => visible(table, r)).filter((r) =>
            call.filters.every(([op, c, v]) =>
              op === "eq" ? r[c] === v : op === "gte" ? String(r[c]) >= String(v) : op === "lte" ? String(r[c]) <= String(v) : op === "cs" ? (v as unknown[]).every((x) => (r[c] as unknown[]).includes(x)) : (v as unknown[]).includes(r[c]),
            ),
          );
          if (call.op === "update") rows.forEach((r) => Object.assign(r, call.payload));
          if (window) rows = rows.slice(window[0], window[1] + 1);
          const wanted = call.columns === undefined || call.columns === "*" ? null : call.columns.split(",").map((c) => c.trim());
          const pick = (r: Row) => (wanted ? Object.fromEntries(wanted.map((c) => [c, r[c]])) : { ...r });
          const data = mode === "many" ? rows.map(pick) : rows[0] ? pick(rows[0]) : null;
          return Promise.resolve({ data, error: null }).then(f);
        },
      };
      return q;
    },
  };
  return { client: client as unknown as WydolniClient, calls };
}

const ATHLETE = "athlete-1";
const OTHER = "athlete-2";
const stamp = "2026-12-20T10:00:00.000Z";

describe("listCoachAthletes", () => {
  it("lists every active link with its permissions, sorted by name", async () => {
    const { client, calls } = fakeClient({
      coach_links: [
        { id: "l1", coach_id: "c", athlete_id: "a1", status: "active", permissions: ["strength_read"], direction: "coach_invites_athlete", invited_email: "zofia@example.test" },
        { id: "l2", coach_id: "c", athlete_id: "a2", status: "active", permissions: ["activities", "plan_write", "bogus"], direction: "athlete_invites_coach", invited_email: "coach@example.test" },
        { id: "l3", coach_id: "c", athlete_id: "a3", status: "revoked", permissions: ["activities"] },
        { id: "l4", coach_id: "other", athlete_id: "a4", status: "active", permissions: ["activities"] },
      ],
      linked_profiles: [{ id: "a1", display_name: "Zofia" }, { id: "a2", display_name: " Adam " }],
    });
    const res = await listCoachAthletes(client, "c");
    expect(res).toEqual({
      ok: true,
      data: [
        { linkId: "l2", athleteId: "a2", displayName: "Adam", email: "", permissions: ["activities", "plan_write"] },
        { linkId: "l1", athleteId: "a1", displayName: "Zofia", email: "zofia@example.test", permissions: ["strength_read"] },
      ],
    });
    expect(calls[0]?.filters).toEqual([["eq", "coach_id", "c"], ["eq", "status", "active"]]);
  });

  it("no links = empty list without asking for profiles; a refusal = no_access", async () => {
    const empty = fakeClient({ coach_links: [] });
    expect(await listCoachAthletes(empty.client, "c")).toEqual({ ok: true, data: [] });
    expect(empty.calls.some((c) => c.table === "linked_profiles")).toBe(false);
    const denied = fakeClient({}, undefined, { code: "42501", message: "rls" });
    expect(await listCoachAthletes(denied.client, "c")).toEqual({ ok: false, reason: "no_access" });
  });
});

describe("hasActiveAthletes", () => {
  it("is true only with an active link as coach", async () => {
    const links = [{ id: "l", coach_id: "c", athlete_id: "a", status: "active" }];
    expect(await hasActiveAthletes(fakeClient({ coach_links: links }).client, "c")).toBe(true);
    expect(await hasActiveAthletes(fakeClient({ coach_links: links }).client, "a")).toBe(false);
    expect(await hasActiveAthletes(fakeClient({}, undefined, { code: "42501", message: "x" }).client, "c")).toBe(false);
  });
});

describe("hasActivityCoach", () => {
  it("needs an active link with the activities permission", async () => {
    const links = [
      { id: "l1", coach_id: "c", athlete_id: "a", status: "active", permissions: ["strength_read"] },
      { id: "l2", coach_id: "c", athlete_id: "b", status: "active", permissions: ["activities", "plan_read"] },
      { id: "l3", coach_id: "c", athlete_id: "d", status: "revoked", permissions: ["activities"] },
    ];
    expect(await hasActivityCoach(fakeClient({ coach_links: links }).client, "a")).toBe(false);
    expect(await hasActivityCoach(fakeClient({ coach_links: links }).client, "b")).toBe(true);
    expect(await hasActivityCoach(fakeClient({ coach_links: links }).client, "d")).toBe(false);
    expect(await hasActivityCoach(fakeClient({}, undefined, { code: "57014", message: "x" }).client, "b")).toBeNull();
  });
});

describe("athleteStore", () => {
  const tables = () => ({
    plan_days: [
      { id: "p1", user_id: ATHLETE, day: "2026-12-21", position: 0, status: "planned", coach_note: "Spokojnie", athlete_note: null, created_at: stamp },
      { id: "p2", user_id: OTHER, day: "2026-12-21", position: 0, status: "planned", coach_note: null, athlete_note: null, created_at: stamp },
    ],
    activities: [
      { id: "a1", user_id: ATHLETE, source: "fit", sport: "run", started_at: stamp, local_date: "2026-12-20", catalog_unit_id: null, created_at: stamp },
    ],
    linked_wellness_days: [{ id: "w1", user_id: ATHLETE, day: "2026-12-20", weight_kg: 70, created_at: stamp }],
    goals: [{ id: "g1", user_id: ATHLETE, created_at: stamp }],
  });

  it("reads the athlete's rows through the existing repositories, scoped to the athlete", async () => {
    const { client, calls } = fakeClient(tables());
    const store = athleteStore(client, ATHLETE);
    const plan = await createPlanRepo(store).listRange("2026-12-20", "2026-12-22");
    expect(plan.map((d) => d.id)).toEqual(["p1"]);
    // The repositories see the athlete as "me".
    expect(plan[0]?.user_id).toBe(LOCAL_USER_ID);
    expect((await createActivitiesRepo(store).list()).map((a) => a.id)).toEqual(["a1"]);
    for (const call of calls) expect(call.filters).toContainEqual(["eq", "user_id", ATHLETE]);
  });

  it("reads the athlete's profile only through linked_profiles", async () => {
    const { client, calls } = fakeClient({ linked_profiles: [{ id: ATHLETE, display_name: "Zofia", level: "B" }, { id: OTHER, display_name: "Adam", level: "A" }] });
    const profile = createProfileRepo(athleteStore(client, ATHLETE));
    expect(await profile.get()).toMatchObject({ id: LOCAL_USER_ID, level: "B" });
    expect(calls.map((c) => c.table)).toEqual(["linked_profiles"]);
    await expect(profile.save({ birthYear: 1990, level: "A", heightCm: null, ageConfirmed: true })).rejects.toThrow("read-only");
  });

  /** The columns a coach's screens load, table by table. A new column here is a new field in the coach's browser. */
  const ALLOWED: Record<string, string[]> = {
    races: ["id", "user_id", "name", "race_date", "distance_m", "priority", "status", "goal_time_s", "created_at", "updated_at"],
    race_results: ["id", "user_id", "race_id", "official_time_s", "created_at", "updated_at"],
    wellness_days: ["id", "user_id", "day", "source", "weight_kg", "sleep_minutes", "resting_hr", "hrv_ms", "steps", "created_at", "updated_at"],
    meals: [
      "id", "user_id", "day", "meal_type", "eaten_at", "food_id", "recipe_id", "name", "grams", "servings", "amount_unit", "kcal", "protein_g", "carbs_g",
      "fat_g", "sugar_g", "fiber_g", "sodium_mg", "created_at", "updated_at",
    ],
    nutrition_settings: ["id", "user_id", "sex", "birth_year", "height_cm", "weight_kg", "deficit_per_day", "created_at", "updated_at"],
  };
  const everyRead = async (store: ReturnType<typeof athleteStore>, table: string) => {
    const rows = localCollection<BaseRow>(store, table);
    return [...(await rows.list()), ...(await rows.listIn("id", ["x1"])), ...(await rows.listBetween("created_at", "2026-12-01", "2026-12-31")), await rows.get("x1")];
  };

  it.each(Object.keys(ALLOWED))("%s: only the listed columns are loaded, from the view when there is one", async (table) => {
    const full = { ...Object.fromEntries(ALLOWED[table]!.map((c) => [c, null])), id: "x1", user_id: ATHLETE, created_at: stamp, extra: "x" };
    const { client, calls } = fakeClient({ [table]: [full], [`linked_${table}`]: [full] });
    const rows = await everyRead(athleteStore(client, ATHLETE, { cacheMs: 0 }), table);
    expect(rows).toHaveLength(4);
    for (const row of rows) expect(row).not.toHaveProperty("extra");
    expect(new Set(calls.map((c) => c.table))).toEqual(new Set([table === "nutrition_settings" ? table : `linked_${table}`]));
    for (const call of calls) expect(call.columns?.split(", ").sort()).toEqual([...ALLOWED[table]!].sort());
  });

  it("reads the table itself, with the same columns, while the database has no view", async () => {
    const row = { id: "x1", user_id: ATHLETE, day: "2026-12-20", weight_kg: 60, created_at: stamp };
    const { client, calls } = fakeClient({ wellness_days: [row] }, undefined, undefined, ["linked_wellness_days"]);
    const store = athleteStore(client, ATHLETE, { cacheMs: 0 });
    const days = localCollection<BaseRow & { day: string }>(store, "wellness_days");
    // Two reads at once both meet the missing view.
    const [all, between] = await Promise.all([days.list(), days.listBetween("day", "2026-12-01", "2026-12-31")]);
    expect([all.length, between.length]).toEqual([1, 1]);
    expect(await days.get("x1")).toMatchObject({ weight_kg: 60 });
    expect(await days.column("day")).toEqual(["2026-12-20"]);
    // Asked for the view only at the start, then for the table.
    expect(calls.map((c) => c.table)).toEqual(["linked_wellness_days", "linked_wellness_days", "wellness_days", "wellness_days", "wellness_days", "wellness_days"]);
    for (const call of calls.slice(0, 5)) expect(call.columns?.split(", ").sort()).toEqual([...ALLOWED.wellness_days!].sort());
  });

  it("any other error of the view is an error, not a read of the table", async () => {
    const { client, calls } = fakeClient({}, undefined, { code: "42501", message: "permission denied" });
    await expect(localCollection<BaseRow>(athleteStore(client, ATHLETE), "wellness_days").list()).rejects.toThrow("permission denied");
    expect(calls.map((c) => c.table)).toEqual(["linked_wellness_days"]);
  });

  it("is read-only and has no consents", async () => {
    const { client, calls } = fakeClient(tables());
    const store = athleteStore(client, ATHLETE);
    const repo = createPlanRepo(store);
    await expect(repo.update("p1", { athlete_note: "x" })).rejects.toThrow(/read-only/);
    await expect(repo.remove("p1")).rejects.toThrow(/read-only/);
    await expect(createActivitiesRepo(store).remove("a1")).rejects.toThrow(/read-only/);
    await expect(createWellnessRepo(store).days.insertMany([])).rejects.toThrow(/read-only/);
    const profiles = localCollection<BaseRow>(store, "profiles");
    expect(await createActivitiesRepo(store).activities.column("local_date")).not.toEqual([]);
    await expect(profiles.insertMany([])).rejects.toThrow(/read-only/);
    await expect(profiles.removeIn("id", [LOCAL_USER_ID])).rejects.toThrow(/read-only/);
    expect(calls.filter((c) => c.op !== "select")).toEqual([]);
    expect((await activeBackend(store))?.consents).toBeUndefined();
  });

  it("refresh drops the cached rows of a table, so a coach's own write is visible at once", async () => {
    const data = tables();
    const { client, calls } = fakeClient(data);
    const store = athleteStore(client, ATHLETE, { cacheMs: 60_000 });
    const repo = createPlanRepo(store);
    await repo.all();
    data.plan_days[0]!.day = "2026-12-23";
    expect((await repo.all())[0]?.day).toBe("2026-12-21");
    expect(calls).toHaveLength(1);
    store.refresh("plan_days");
    expect((await repo.all())[0]?.day).toBe("2026-12-23");
  });

  it("tables outside the coach scope stay empty and are never queried", async () => {
    const { client, calls } = fakeClient(tables());
    const store = athleteStore(client, ATHLETE);
    const backend = await activeBackend(store);
    expect(backend?.handles("goals")).toBe(false);
    expect(backend?.collection("goals")).toBeNull();
    expect(backend?.handles("ai_messages")).toBe(false);
    const trends = await createTrendsReader(store).load("2026-12-01", "2026-12-21", "2026-12-21");
    expect(trends.days).toEqual([{ day: "2026-12-20", weightKg: 70, steps: null, sleepHours: null, rhr: null, hrv: null, mood: null, energy: null }]);
    expect(calls.some((c) => c.table === "goals")).toBe(false);
  });

  it("a missing permission (RLS returns nothing) gives empty data, not an error", async () => {
    const { client } = fakeClient(tables(), (table) => table !== "linked_wellness_days");
    const trends = await createTrendsReader(athleteStore(client, ATHLETE)).load("2026-12-01", "2026-12-21", "2026-12-21");
    expect(trends.days).toEqual([]);
  });
});

describe("setCoachNote", () => {
  it("writes only coach_note on the athlete's day", async () => {
    const data = tables();
    const { client, calls } = fakeClient(data);
    expect(await setCoachNote(client, ATHLETE, "p1", "  Tempo 4:30, nie szybciej  ")).toEqual({ ok: true, data: "Tempo 4:30, nie szybciej" });
    const write = calls.find((c) => c.op === "update");
    expect(write?.payload).toEqual({ coach_note: "Tempo 4:30, nie szybciej" });
    expect(write?.filters).toEqual([["eq", "id", "p1"], ["eq", "user_id", ATHLETE]]);
    expect(data.plan_days[0]?.athlete_note).toBeNull();
  });

  it("an empty text clears the note; a long one is cut to the limit", async () => {
    const data = tables();
    const { client } = fakeClient(data);
    expect(await setCoachNote(client, ATHLETE, "p1", "   ")).toEqual({ ok: true, data: null });
    const long = await setCoachNote(client, ATHLETE, "p1", "x".repeat(COACH_NOTE_MAX_LENGTH + 10));
    expect(long.ok && long.data?.length).toBe(COACH_NOTE_MAX_LENGTH);
  });

  it("another athlete's day or a refusal is no_access", async () => {
    const { client } = fakeClient(tables());
    expect(await setCoachNote(client, ATHLETE, "p2", "x")).toEqual({ ok: false, reason: "no_access" });
    const denied = fakeClient(tables(), undefined, { code: "42501", message: "rls" });
    expect(await setCoachNote(denied.client, ATHLETE, "p1", "x")).toEqual({ ok: false, reason: "no_access" });
  });

  function tables() {
    return {
      plan_days: [
        { id: "p1", user_id: ATHLETE, coach_note: null as string | null, athlete_note: null },
        { id: "p2", user_id: OTHER, coach_note: null as string | null, athlete_note: null },
      ],
    };
  }
});
