import { describe, expect, it } from "vitest";
import { getUnit, UNIT_CATEGORIES } from "@wydolni/core/catalog";
import { parsePlanPaces } from "@wydolni/core/plan-paces";
import { workoutFromPlanDay } from "@wydolni/core/workout";
import { addCoachPlanDay, addCoachPlanDays, coachCopyFields, coachPlanCopies, coachWorkoutOf, coachWorkoutPatch, removeCoachPlanDay, updateCoachPlanDay } from "./coach-plan";
import { catalogUnitId, newPlanDay, planDayHeadline, planDayOwnText, resizedPlanDay, workoutFields, type PlanDayRow, type WorkoutAthlete } from "./plan";
import type { WydolniClient } from "./supabase";

const ATHLETE = "athlete-1";
const v1 = "2026-12-20T10:00:00.123456+00:00";
const athlete: WorkoutAthlete = { level: "B", t10k: 270, hrZones: null };
const minutes = (s: number) => `${s / 60} min`;

const day = (over: Partial<PlanDayRow> = {}): PlanDayRow =>
  ({ ...newPlanDay({ day: "2026-12-23", unit: "E1", distanceKm: 10 }), ...workoutFields("E1", { km: 10 }, athlete), id: "p1", user_id: ATHLETE, created_at: v1, updated_at: v1, ...over }) as PlanDayRow;

/** Runs the recorded filters against `rows`, as PostgREST would; `is` is a null test. */
function fakeClient(rows: PlanDayRow[], error?: { code: string; message: string }) {
  const writes: { op: string; payload?: unknown }[] = [];
  const client = {
    from(table: string) {
      expect(table).toBe("plan_days");
      const tests: ((r: Record<string, unknown>) => boolean)[] = [];
      let op = "select";
      let payload: object = {};
      const q = {
        insert: (p: object) => { op = "insert"; payload = p; return q; },
        update: (p: object) => { op = "update"; payload = p; return q; },
        delete: () => { op = "delete"; return q; },
        eq: (c: string, v: unknown) => { tests.push((r) => r[c] === v); return q; },
        is: (c: string, v: null) => { tests.push((r) => r[c] === v); return q; },
        select: () => q,
        single: () => q,
        maybeSingle: () => q,
        then: (f: (v: unknown) => unknown) => {
          writes.push(op === "delete" ? { op } : { op, payload });
          if (error) return Promise.resolve({ data: null, error }).then(f);
          if (op === "insert") return Promise.resolve({ data: Array.isArray(payload) ? payload.map((_, i) => ({ id: `new${i}` })) : { id: "new" }, error: null }).then(f);
          const hit = rows.find((r) => tests.every((t) => t(r as unknown as Record<string, unknown>)));
          if (hit && op === "update") Object.assign(hit, payload);
          if (hit && op === "delete") rows.splice(rows.indexOf(hit), 1);
          return Promise.resolve({ data: hit ? { id: hit.id } : null, error: null }).then(f);
        },
      };
      return q;
    },
  };
  return { client: client as unknown as WydolniClient, writes };
}

describe("coachWorkoutPatch", () => {
  it("nothing touched = nothing to save, also for a distance shown rounded", () => {
    const row = day({ planned_distance_m: 14_250 });
    expect(coachWorkoutPatch(coachWorkoutOf(row), row, [row], athlete, minutes)).toEqual({});
  });

  it("only the date changes: the day lands after the workouts already there", () => {
    const row = day();
    const there = day({ id: "p2", day: "2026-12-25", position: 1 });
    expect(coachWorkoutPatch({ ...coachWorkoutOf(row), day: "2026-12-25" }, row, [row, there], athlete, minutes)).toEqual({ day: "2026-12-25", position: 2 });
  });

  it("a new workout: every column from core and the athlete's data, phase of that week", () => {
    const there = day({ phase: "build" });
    const patch = coachWorkoutPatch({ workout: { unit: "P4", kind: "km", amount: "12" }, day: "2026-12-24", description: "" }, null, [there], athlete, minutes);
    expect(patch).toEqual({ ...workoutFields("P4", { km: 12 }, athlete), day: "2026-12-24", position: 0, phase: "build" });
  });

  it("own description wins over the catalog's; clearing it brings the catalog text back", () => {
    const row = day();
    const own = coachWorkoutPatch({ ...coachWorkoutOf(row), description: " 3×2 km " }, row, [row], athlete, minutes);
    expect(own).toEqual({ description: "3×2 km" });
    const withOwn = day({ description: "3×2 km" });
    expect(coachWorkoutOf(withOwn).description).toBe("3×2 km");
    expect(coachWorkoutPatch({ ...coachWorkoutOf(withOwn), description: "" }, withOwn, [withOwn], athlete, minutes)).toEqual({ description: getUnit("E1")!.description });
  });

  it("a day of a level-based plan: its generated text is not the coach's; the coach's words end its own paces", () => {
    const row = day({ title: "5×1 km", description: "Rozgrzewka ok. 2 km, 5×1 km, przerwa 1:30.", intensity: "T10K 5 km @4:30 · L @5:40–6:10" });
    expect(planDayOwnText(row)).toBeNull();
    expect(coachWorkoutOf(row).description).toBe("");
    expect(coachWorkoutPatch(coachWorkoutOf(row), row, [row], athlete, minutes)).toEqual({});
    const patch = coachWorkoutPatch({ ...coachWorkoutOf(row), description: "4×1 km luźniej" }, row, [row], athlete, minutes)!;
    expect(patch).toEqual({ title: null, description: "4×1 km luźniej", intensity: "T10K 5 km" });
    expect(planDayOwnText({ ...row, ...patch })).toBe("4×1 km luźniej");
  });

  it("the watch file: the plan's session until the coach writes another one, then none that contradicts the words", () => {
    const row = day({ catalog_unit_id: catalogUnitId("P3"), title: "4×1 km", description: "Rozgrzewka ok. 2 km. 4×1 km, przerwa 1:30. Schłodzenie ok. 2 km.", intensity: "T10K 4 km @4:35 · E @5:40–6:10" });
    const watch = (r: PlanDayRow) =>
      workoutFromPlanDay({ unitCode: "P3", title: r.title, description: r.description, ownText: planDayOwnText(r) !== null, distanceKm: 9, paces: parsePlanPaces(r.intensity), t10k: 270, hrZones: null, level: "B", target: "pace" });
    expect(watch(row)?.steps.find((s) => s.kind === "repeat")).toMatchObject({ count: 4 });
    const patch = coachWorkoutPatch({ ...coachWorkoutOf(row), description: "6×400 m szybko, przerwa 200 m trucht" }, row, [row], athlete, minutes)!;
    expect(watch({ ...row, ...patch })).toBeNull();
    // the old name does not stay above the new words
    expect(planDayHeadline({ ...row, ...patch })).toMatchObject({ text: "10 km", catalog: { code: "P3", name: UNIT_CATEGORIES.P.name } });
  });

  it("other km of a day of a level-based plan keep its session and paces while the hard part fits", () => {
    const km = (row: PlanDayRow, amount: string) => coachWorkoutPatch({ ...coachWorkoutOf(row), workout: { ...coachWorkoutOf(row).workout, amount } }, row, [row], athlete, minutes)!;
    const easy = day({ title: "10 km spokojnie", description: "Spokojnie.", intensity: "E @5:40–6:10" });
    const longer = { ...easy, ...km(easy, "12") };
    expect(longer).toMatchObject({ title: "12 km spokojnie", planned_distance_m: 12_000, intensity: "E @5:40–6:10" });
    const hard = day({ catalog_unit_id: catalogUnitId("P3"), title: "5×1 km", description: "Rozgrzewka ok. 2 km. 5×1 km, przerwa 1:00 truchtu. Schłodzenie ok. 2 km.", intensity: "Q 5 km @4:30 · E @5:40–6:10" });
    expect(km(hard, "12")).toEqual({ planned_distance_m: 12_000, planned_duration_s: null, title: "5×1 km", description: "Rozgrzewka ok. 3 km. 5×1 km, przerwa 1:00 truchtu. Schłodzenie ok. 3 km." });
    // too short: the form says so first, then the catalog's session is saved
    expect(resizedPlanDay({ ...coachWorkoutOf(hard).workout, amount: "6" }, hard)).toEqual({ fits: false, minKm: 8 });
    expect(km(hard, "6")).toMatchObject({ ...workoutFields("P3", { km: 6 }, athlete) });
    // the coach's own words with new km: they replace the plan's name, text and paces
    const own = coachWorkoutPatch({ ...coachWorkoutOf(hard), workout: { ...coachWorkoutOf(hard).workout, amount: "12" }, description: "Po płaskim" }, hard, [hard], athlete, minutes);
    expect(own).toMatchObject({ title: null, description: "Po płaskim", intensity: "Q 5 km", planned_distance_m: 12_000 });
  });

  it("an unreadable amount = null", () => {
    expect(coachWorkoutPatch({ workout: { unit: "E1", kind: "km", amount: "" }, day: "2026-12-24", description: "" }, null, [], athlete, minutes)).toBeNull();
  });
});

describe("coachCopyFields", () => {
  const source = day({ title: "10 km spokojnie", description: "Spokojnie.", intensity: "E @5:40–6:10", athlete_note: "x", coach_note: "y" });
  const copy = (over: Partial<ReturnType<typeof coachWorkoutOf>>) => coachCopyFields({ ...coachWorkoutOf(source), day: "2026-12-30", ...over }, source, [source], athlete, minutes)!;

  it("an untouched copy keeps the title and saved paces, without notes", () => {
    const fields = copy({});
    expect(fields).toMatchObject({ day: "2026-12-30", position: 0, title: "10 km spokojnie", description: "Spokojnie.", intensity: "E @5:40–6:10", planned_distance_m: 10_000 });
    expect(Object.keys(fields)).not.toEqual(expect.arrayContaining(["athlete_note"]));
    expect(Object.keys(fields)).not.toEqual(expect.arrayContaining(["coach_note"]));
  });

  it("what was changed in the form wins", () => {
    expect(copy({ workout: { ...coachWorkoutOf(source).workout, amount: "12" } })).toMatchObject({ day: "2026-12-30", planned_distance_m: 12_000 });
    expect(copy({ description: "Po płaskim" })).toMatchObject({ title: null, description: "Po płaskim", intensity: null });
    expect(copy({ workout: { ...coachWorkoutOf(source).workout, amount: "" } })).toBeNull();
  });
});

describe("coachPlanCopies", () => {
  it("carries the workout and its description, nothing of the old day", () => {
    const source = day({ description: "6×1 km", status: "done", athlete_note: "ciężko", coach_note: "Spokojnie", hr_limit: 150, position: 3, phase: "build" });
    const [copy] = coachPlanCopies([{ source, day: "2026-12-30" }], [source]);
    expect(copy).toEqual({ ...workoutFields("E1", { km: 10 }, athlete), description: "6×1 km", hr_limit: 150, day: "2026-12-30", position: 0, phase: null });
  });

  it("two copies on one day keep their order, after what is there", () => {
    const there = day({ id: "p9", day: "2026-12-30", phase: "base" });
    const copies = coachPlanCopies([{ source: day({ title: "rano" }), day: "2026-12-30" }, { source: day({ title: "wieczór" }), day: "2026-12-30" }], [there]);
    expect(copies.map((c) => [c.title, c.position, c.phase])).toEqual([["rano", 1, "base"], ["wieczór", 2, "base"]]);
  });
});

describe("coach writes", () => {
  it("adds several days in one statement, only the coach's columns; nothing to add = no request", async () => {
    const { client, writes } = fakeClient([]);
    expect(await addCoachPlanDays(client, ATHLETE, [])).toEqual({ ok: true, ids: [] });
    const smuggled = { day: "2026-12-31", title: "B", status: "done" };
    expect(await addCoachPlanDays(client, ATHLETE, [{ day: "2026-12-30", title: "A" }, smuggled])).toEqual({ ok: true, ids: ["new0", "new1"] });
    expect(writes).toEqual([{ op: "insert", payload: [{ day: "2026-12-30", title: "A", user_id: ATHLETE }, { day: "2026-12-31", title: "B", user_id: ATHLETE }] }]);
    expect(await addCoachPlanDays(fakeClient([], { code: "42501", message: "rls" }).client, ATHLETE, [{ day: "2026-12-30" }])).toEqual({ ok: false, reason: "no_access" });
  });


  it("add: the row belongs to the athlete and carries only the coach's columns", async () => {
    const { client, writes } = fakeClient([]);
    const smuggled = { day: "2026-12-24", title: "E", athlete_note: "x", status: "done", race_id: "r" };
    expect(await addCoachPlanDay(client, ATHLETE, smuggled)).toEqual({ ok: true, id: "new" });
    expect(writes).toEqual([{ op: "insert", payload: { day: "2026-12-24", title: "E", user_id: ATHLETE } }]);
  });

  it("update: saves the version the coach saw; nothing to save = no request", async () => {
    const rows = [day()];
    const { client, writes } = fakeClient(rows);
    expect(await updateCoachPlanDay(client, ATHLETE, rows[0]!, {})).toEqual({ ok: true, id: "p1" });
    expect(writes).toEqual([]);
    expect(await updateCoachPlanDay(client, ATHLETE, rows[0]!, { day: "2026-12-24" })).toEqual({ ok: true, id: "p1" });
    expect(rows[0]!.day).toBe("2026-12-24");
  });

  it.each<[string, Partial<PlanDayRow>]>([
    ["changed since", { updated_at: "2026-12-20T11:00:00+00:00" }],
    ["finished by the athlete", { status: "done" }],
    ["a race day", { race_id: "r1" }],
    ["another athlete's", { user_id: "athlete-2" }],
  ])("update and delete refuse a day that is %s", async (_, over) => {
    const rows = [day(over)];
    const { client } = fakeClient(rows);
    const seen = { id: "p1", updated_at: v1 };
    expect(await updateCoachPlanDay(client, ATHLETE, seen, { title: "x" })).toEqual({ ok: false, reason: "conflict" });
    expect(await removeCoachPlanDay(client, ATHLETE, seen)).toEqual({ ok: false, reason: "conflict" });
    expect(rows).toEqual([day(over)]);
  });

  it("delete: removes a planned day, but never one with the athlete's note", async () => {
    const noted = [day({ athlete_note: "Bolała łydka" })];
    expect(await removeCoachPlanDay(fakeClient(noted).client, ATHLETE, noted[0]!)).toEqual({ ok: false, reason: "conflict" });
    expect(noted).toHaveLength(1);
    const rows = [day()];
    expect(await removeCoachPlanDay(fakeClient(rows).client, ATHLETE, rows[0]!)).toEqual({ ok: true, id: "p1" });
    expect(rows).toEqual([]);
  });

  it("a refusal by the database = no_access", async () => {
    const { client } = fakeClient([day()], { code: "42501", message: "rls" });
    expect(await addCoachPlanDay(client, ATHLETE, { day: "2026-12-24" })).toEqual({ ok: false, reason: "no_access" });
    expect(await removeCoachPlanDay(client, ATHLETE, day())).toEqual({ ok: false, reason: "no_access" });
  });
});
