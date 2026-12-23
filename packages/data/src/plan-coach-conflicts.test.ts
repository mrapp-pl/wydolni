import { describe, expect, it } from "vitest";
import { type BaseRow, type Collection, localCollection, RowChangedError } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { catalogCodeFromId, createPlanRepo, isFromCoach, leftoverRaceDays, plannedRaceDay, type PlanDayRow, workoutFields, workoutFormFields } from "./plan";
import { withRemote, type RemoteSource } from "./remote";
import { memoryStore } from "./store";
import { supabaseRemote } from "./supabase";
import { fakeSupabase } from "./testing/fake-supabase";

// The athlete's side of a plan shared with a coach: nothing the coach wrote may disappear without the athlete knowing.

const ME = "11111111-1111-4111-8111-111111111111";
const COACH = "33333333-3333-4333-8333-333333333333";

function clock() {
  let tick = 0;
  return { now: () => new Date(Date.UTC(2026, 11, 1, 12, 0, tick++)) };
}

describe("guarded writes in the browser store", () => {
  it("a stale version is refused and nothing changes; the current one goes through", async () => {
    const days = localCollection<PlanDayRow>(memoryStore(), "plan_days", clock());
    const plan = createPlanRepo(memoryStore(), clock());
    const seen = await plan.add({ day: "2026-12-22", unit: "E1", distanceKm: 10 });
    const fresh = await plan.update(seen.id, { day: "2026-12-23" }, seen);
    await expect(plan.update(seen.id, { day: "2026-12-24" }, seen)).rejects.toBeInstanceOf(RowChangedError);
    await expect(plan.remove(seen.id, seen)).rejects.toBeInstanceOf(RowChangedError);
    expect((await plan.all()).map((d) => d.day)).toEqual(["2026-12-23"]);
    await plan.remove(seen.id, fresh);
    expect(await plan.all()).toEqual([]);
    await expect(days.update("missing", {}, { updated_at: null })).rejects.toBeInstanceOf(RowChangedError);
  });
});

describe("guarded writes on the account", () => {
  function account() {
    const fake = fakeSupabase({ userId: ME });
    const plan = createPlanRepo(withRemote(memoryStore(), supabaseRemote(fake.client)));
    /** The coach's session writes straight to the shared table; the database stamps the new version. */
    const coachWrites = (id: string, patch: object) =>
      Object.assign(fake.rows("plan_days").find((r) => r.id === id)!, patch, { updated_by: COACH, updated_at: `coach-${id}` });
    return { fake, plan, coachWrites };
  }

  it("the athlete's stale edit, move and delete are refused after the coach's change", async () => {
    const { fake, plan, coachWrites } = account();
    const seen = await plan.add({ day: "2026-12-22", unit: "E1", distanceKm: 10 });
    coachWrites(seen.id, { planned_distance_m: 14_000 });
    await expect(plan.update(seen.id, { planned_distance_m: 9000 }, seen)).rejects.toBeInstanceOf(RowChangedError);
    await expect(plan.remove(seen.id, seen)).rejects.toBeInstanceOf(RowChangedError);
    expect(fake.rows("plan_days")[0]).toMatchObject({ planned_distance_m: 14_000, updated_by: COACH });
  });

  it("status and own note need no version and leave the coach's workout alone", async () => {
    const { fake, plan, coachWrites } = account();
    const seen = await plan.add({ day: "2026-12-22", unit: "E1", distanceKm: 10 });
    coachWrites(seen.id, { planned_distance_m: 14_000, coach_note: "Spokojnie" });
    await plan.setStatus(seen.id, "done");
    await plan.update(seen.id, { athlete_note: "Dobrze poszło" });
    expect(fake.rows("plan_days")[0]).toMatchObject({ planned_distance_m: 14_000, coach_note: "Spokojnie", status: "done", athlete_note: "Dobrze poszło" });
  });

  it("applyPatches: one row changed by the coach = the whole proposal is refused before the first write", async () => {
    const { plan, coachWrites } = account();
    const a = await plan.add({ day: "2026-12-22", unit: "E1", distanceKm: 10 });
    const b = await plan.add({ day: "2026-12-23", unit: "E1", distanceKm: 8 });
    coachWrites(b.id, { day: "2026-12-26" });
    await expect(plan.applyPatches([{ row: a, patch: { day: "2026-12-29" } }, { row: b, patch: { day: "2026-12-30" } }])).rejects.toBeInstanceOf(RowChangedError);
    const after = await createPlanRepoDays(plan);
    expect(after).toEqual([["2026-12-22", a.id], ["2026-12-26", b.id]]);
  });

  it("applyPatches: the same day changed twice in one proposal (moved, then shortened)", async () => {
    const { plan } = account();
    const a = await plan.add({ day: "2026-12-22", unit: "E1", distanceKm: 10 });
    await plan.applyPatches([{ row: a, patch: { day: "2026-12-29" } }, { row: a, patch: { planned_distance_m: 6000 } }]);
    expect((await plan.all())[0]).toMatchObject({ day: "2026-12-29", planned_distance_m: 6000 });
  });

  it("a new block keeps days added, changed or noted by the coach, and the block's race still gets in", async () => {
    const { fake, plan, coachWrites } = account();
    await plan.add({ day: "2026-12-21", unit: "E1", distanceKm: 7 });
    const changed = await plan.add({ day: "2026-12-22", unit: "E1", distanceKm: 8 });
    const noted = await plan.add({ day: "2026-12-23", unit: "E1", distanceKm: 9 });
    const raceDay = await plan.add({ day: "2026-12-27", unit: "E1", distanceKm: 5 });
    coachWrites(changed.id, { planned_distance_m: 12_000 });
    coachWrites(raceDay.id, { title: "Rozruch" });
    Object.assign(fake.rows("plan_days").find((r) => r.id === noted.id)!, { coach_note: "Płasko" });
    const res = await plan.replacePlanned("2026-12-21", "2026-12-27", [
      { day: "2026-12-21", unit: "P1", distanceKm: 10 },
      { day: "2026-12-22", unit: "P1", distanceKm: 10 },
      { day: "2026-12-23", unit: "P1", distanceKm: 10 },
      { day: "2026-12-27", title: "Bieg uliczny", distanceKm: 10, raceId: "race-1" },
    ]);
    expect(res).toEqual({ removed: 1, added: 2, coachKept: 3 });
    expect((await plan.all()).map((d) => [d.day, catalogCodeFromId(d.catalog_unit_id), d.planned_distance_m])).toEqual([
      ["2026-12-21", "P1", 10_000],
      ["2026-12-22", "E1", 12_000],
      ["2026-12-23", "E1", 9000],
      ["2026-12-27", "E1", 5000],
      ["2026-12-27", null, 10_000],
    ]);
  });
});

const createPlanRepoDays = async (plan: ReturnType<typeof createPlanRepo>) => (await plan.all()).map((d) => [d.day, d.id]);

describe("plannedRaceDay", () => {
  it("the athlete's own planned day of the race; not a done day, another race or a coach's day", () => {
    const day = (over: Partial<PlanDayRow>) => ({ day: "2027-03-21", race_id: "r1", status: "planned", created_by: LOCAL_USER_ID, updated_by: LOCAL_USER_ID, coach_note: null, ...over }) as PlanDayRow;
    expect(plannedRaceDay([day({}), day({ day: "2027-03-28", race_id: "r2" })], "r1")).toBe("2027-03-21");
    expect(plannedRaceDay([day({ status: "done" }), day({ created_by: COACH }), day({ race_id: null })], "r1")).toBeNull();
  });
});

describe("leftoverRaceDays", () => {
  const OWN = { created_by: LOCAL_USER_ID, updated_by: LOCAL_USER_ID, coach_note: null };
  it("only the days after the new plan and after any other planned race, up to the old race day", () => {
    const race = (id: string, day: string) => ({ day, race_id: id, status: "planned", ...OWN }) as PlanDayRow;
    expect(leftoverRaceDays([race("a", "2027-03-21")], "a", "2027-03-07")).toEqual({ from: "2027-03-08", to: "2027-03-21" });
    expect(leftoverRaceDays([race("b", "2027-03-14"), race("a", "2027-03-21")], "a", "2027-03-07")).toEqual({ from: "2027-03-15", to: "2027-03-21" });
    // the race was inside a longer plan for another race: those days stay, only the old race day goes
    expect(leftoverRaceDays([race("a", "2027-03-21"), race("c", "2027-04-18")], "a", "2027-03-07")).toEqual({ from: "2027-03-21", to: "2027-03-21" });
    expect(leftoverRaceDays([race("a", "2027-03-07")], "a", "2027-03-07")).toBeNull();
    expect(leftoverRaceDays([race("b", "2027-03-14")], "a", "2027-03-07")).toBeNull();
  });
});

describe("isFromCoach", () => {
  it("someone else's authorship or a coach note; never the athlete's own or an old day without an author", () => {
    const own = { created_by: LOCAL_USER_ID, updated_by: LOCAL_USER_ID, coach_note: null };
    expect(isFromCoach(own)).toBe(false);
    expect(isFromCoach({ created_by: null, updated_by: null, coach_note: null })).toBe(false);
    expect(isFromCoach({ ...own, created_by: COACH })).toBe(true);
    expect(isFromCoach({ ...own, updated_by: COACH })).toBe(true);
    expect(isFromCoach({ ...own, coach_note: "Płasko" })).toBe(true);
  });
});

describe("workout columns", () => {
  const athlete = { level: "B", t10k: 270, hrZones: null } as const;
  const minutes = (s: number) => `${s / 60} min`;

  it("distance and time exclude each other; a timed day is titled by its time", () => {
    expect(workoutFields("E1", { km: 10 }, athlete)).toMatchObject({ planned_distance_m: 10_000, planned_duration_s: null });
    expect(workoutFormFields({ unit: "E1", kind: "min", amount: "45" }, athlete, minutes)).toMatchObject({ title: "45 min", planned_distance_m: null, planned_duration_s: 2700 });
  });

  it("a workout without a catalog unit changes only its amount; an unreadable amount is null", () => {
    expect(workoutFormFields({ unit: "", kind: "min", amount: "30" }, athlete, minutes)).toEqual({ planned_distance_m: null, planned_duration_s: 1800 });
    expect(workoutFormFields({ unit: "E1", kind: "km", amount: "dużo" }, athlete, minutes)).toBeNull();
  });
});

describe("a new block saved over an old one", () => {
  const WEEK = ["2026-12-21", "2026-12-22", "2026-12-23"];
  const newBlock = WEEK.map((day) => ({ day, unit: "P1", distanceKm: 10 }) as const);

  /** An account with an old block; `onRemove` runs before the old days are removed and may break the connection. */
  async function oldBlock(onRemove: (n: number) => void = () => {}) {
    const fake = fakeSupabase({ userId: ME });
    const source = supabaseRemote(fake.client);
    let n = 0;
    const cut: RemoteSource = {
      async current() {
        const backend = await source.current();
        if (!backend) return null;
        return {
          ...backend,
          userId: backend.userId,
          handles: (name) => backend.handles(name),
          collection<T extends BaseRow>(name: string): Collection<T> | null {
            const days = backend.collection<T>(name);
            if (!days || name !== "plan_days") return days;
            return { ...days, removeSeen: async (seen) => (onRemove(++n), days.removeSeen(seen)) };
          },
        };
      },
    };
    const plan = createPlanRepo(withRemote(memoryStore(), cut));
    for (const day of WEEK) await plan.add({ day, unit: "E1", distanceKm: 8 });
    const units = async () => (await plan.all()).map((d) => `${d.day.slice(-2)} ${catalogCodeFromId(d.catalog_unit_id)}`).sort();
    return { fake, plan, units };
  }

  it("a connection lost while the old days are removed: the whole new block is there, and saving again leaves only it", async () => {
    const { plan, units } = await oldBlock((n) => {
      if (n === 1) throw new Error("offline");
    });
    await expect(plan.replacePlanned("2026-12-21", "2026-12-23", newBlock)).rejects.toThrow("offline");
    expect(await units()).toEqual(expect.arrayContaining(["21 P1", "22 P1", "23 P1"]));
    await plan.replacePlanned("2026-12-21", "2026-12-23", newBlock);
    expect(await units()).toEqual(["21 P1", "22 P1", "23 P1"]);
  });

  it("pressed twice: every day is there once", async () => {
    const { plan, units } = await oldBlock();
    await Promise.all([plan.replacePlanned("2026-12-21", "2026-12-23", newBlock), plan.replacePlanned("2026-12-21", "2026-12-23", newBlock)]);
    expect(await units()).toEqual(["21 P1", "22 P1", "23 P1"]);
  });

  it("new days that cannot be saved leave the old block as it was", async () => {
    const { fake, plan, units } = await oldBlock();
    fake.failNextInsert("plan_days");
    await expect(plan.replacePlanned("2026-12-21", "2026-12-23", newBlock)).rejects.toThrow();
    expect(await units()).toEqual(["21 E1", "22 E1", "23 E1"]);
  });

  it("a day the coach changes during the save stays, without the new one next to it", async () => {
    const seen: { fake?: ReturnType<typeof fakeSupabase> } = {};
    const { fake, plan, units } = await oldBlock((n) => {
      const row = seen.fake?.rows("plan_days").find((r) => r.day === "2026-12-22");
      if (n === 1 && row) Object.assign(row, { planned_distance_m: 12_000, updated_by: COACH, updated_at: "coach" });
    });
    seen.fake = fake;
    const res = await plan.replacePlanned("2026-12-21", "2026-12-23", newBlock);
    expect(res).toEqual({ removed: 2, added: 2, coachKept: 1 });
    expect(await units()).toEqual(["21 P1", "22 E1", "23 P1"]);
  });
});
