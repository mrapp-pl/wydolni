import { describe, expect, it } from "vitest";
import { createActivitiesRepo } from "./activities";
import { calendarTrainingFacts, trainedDates } from "./calendar-training";
import { memoryStore } from "./store";
import { createStrengthRepo } from "./strength";
import { planRangeToIcs } from "./plan-ics";
import type { PlanDayRow } from "./plan";
import { strengthWeeksTable } from "@wydolni/core/strength-weeks";
import { strengthCalendarDays, strengthDatedSessions, strengthDayMinutes, strengthIcsEvents, strengthLoadIn, strengthMinutesReader } from "./strength-calendar";
import { resolveNutritionDay } from "./nutrition-day";
import { defaultModules, isStrengthOn } from "@wydolni/core/app-modules";

async function seeded() {
  const store = memoryStore();
  let n = 0;
  const repo = createStrengthRepo(store, { newId: () => `id${++n}`, now: () => new Date(Date.UTC(2026, 11, 1, 10, 0, n)) });
  const program = await repo.createProgram({ title: "Siła", weeks: 2 });
  const a = await repo.addSession(program.id, 1, "A");
  const b = await repo.addSession(program.id, 1, "B");
  const hip = await repo.addPrescription(a.id, { exercise: "hip thrust", reps_text: "8", sets: 2 });
  await repo.updateSession(a.id, { planned_on: "2026-12-10" });
  await repo.updateSession(b.id, { planned_on: "2027-01-20" });
  return { store, repo, program, hip };
}

describe("strengthCalendarDays (#2024)", () => {
  it("returns only dated sessions inside the range, not done before any set is ticked", async () => {
    const { store } = await seeded();
    expect(await strengthCalendarDays(store, "2026-11-30", "2027-01-03")).toEqual([{ day: "2026-12-10", label: "A", week: 1, done: false }]);
    expect(await strengthCalendarDays(store, "2027-01-01", "2027-01-31")).toEqual([{ day: "2027-01-20", label: "B", week: 1, done: false }]);
    expect(await strengthCalendarDays(store, "2026-01-01", "2026-01-31")).toEqual([]);
  });

  it("marks a session done once its exercises are finished", async () => {
    const { store, repo, hip } = await seeded();
    await repo.logSet(hip.id, { set_no: 1 });
    await repo.logSet(hip.id, { set_no: 2 });
    await repo.setExerciseStatus(hip.id, "done");
    const [day] = await strengthCalendarDays(store, "2026-12-01", "2026-12-31");
    expect(day?.done).toBe(true);
  });

  it("trainedDates: a finished strength session and any journal entry, the same days the food calendar marks", async () => {
    const { store, repo, hip } = await seeded();
    const { addManual } = createActivitiesRepo(store);
    await addManual({ started_at: "2026-12-12T08:00:00.000Z", local_date: "2026-12-12", sport: "ride", distance_m: 20000, duration_s: 3600 });
    await addManual({ started_at: "2026-12-22T08:00:00.000Z", local_date: "2026-12-22", sport: "run", distance_m: 5000, duration_s: 1800 });
    expect(await trainedDates(store, "2026-12-07", "2026-12-13")).toEqual(["2026-12-12"]);
    await repo.logSet(hip.id, { set_no: 1 });
    await repo.logSet(hip.id, { set_no: 2 });
    await repo.setExerciseStatus(hip.id, "done");
    expect(await trainedDates(store, "2026-12-07", "2026-12-13")).toEqual(["2026-12-10", "2026-12-12"]);
  });

  it("skips archived programs", async () => {
    const { store, repo, program } = await seeded();
    await repo.updateProgram(program.id, { status: "archived" });
    expect(await strengthCalendarDays(store, "2026-12-01", "2026-12-31")).toEqual([]);
  });

  it("feeds the calendar training facts: planned until done, then trained", async () => {
    expect(calendarTrainingFacts("2026-12-10", [], [], [{ day: "2026-12-10", done: false }])).toMatchObject({ trainingPlanned: true, trained: false });
    expect(calendarTrainingFacts("2026-12-10", [], [], [{ day: "2026-12-10", done: true }])).toMatchObject({ trainingPlanned: true, trained: true });
    expect(calendarTrainingFacts("2026-12-11", [], [], [{ day: "2026-12-10", done: true }])).toMatchObject({ trainingPlanned: false, trained: false });
  });
});

describe("strengthLoadIn (#2100)", () => {
  it("returns estimated strength load rows for sessions trained inside the range", async () => {
    const { store, repo, hip } = await seeded();
    await repo.logSet(hip.id, { set_no: 1 });
    await repo.logSet(hip.id, { set_no: 2 });
    const rows = await strengthLoadIn(store, "2026-11-25", "2026-12-14");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ date: "2026-12-01", sport: "strength", rpe: null });
    expect(rows[0]?.durationS).toBeGreaterThan(0);
    expect(await strengthLoadIn(store, "2026-12-02", "2026-12-14")).toEqual([]);
  });

  it("is empty when nothing was logged", async () => {
    const { store } = await seeded();
    expect(await strengthLoadIn(store, "2026-11-01", "2027-01-31")).toEqual([]);
  });
});

describe("strengthIcsEvents (#2097)", () => {
  const labels = { summary: (label: string, n: number) => `Siłownia: Trening ${label} · ${n}` };

  it("dated sessions with exercises become events; empty, undated and archived ones do not", async () => {
    const { store, repo, program } = await seeded();
    const events = await strengthIcsEvents(store, { from: "2026-12-07", to: "2026-12-13" }, labels);
    expect(events).toEqual([expect.objectContaining({ uid: "strength-id2", date: "2026-12-10", summary: "Siłownia: Trening A · 1" })]);
    expect(events[0]?.description).toContain("hip thrust — 2 × 8");
    // session B (2027-01-20) has no exercises → no event
    expect(await strengthIcsEvents(store, { from: "2027-01-01", to: "2027-01-31" }, labels)).toEqual([]);
    await repo.updateProgram(program.id, { status: "archived" });
    expect(await strengthIcsEvents(store, { from: "2026-12-07", to: "2026-12-13" }, labels)).toEqual([]);
  });

  it("merges into the plan week file next to plan days", async () => {
    const { store } = await seeded();
    const extra = await strengthIcsEvents(store, { from: "2026-12-07", to: "2026-12-13" }, labels);
    const day = { id: "d1", day: "2026-12-12", race_id: null, status: "planned", title: "Długie 14 km", description: null, catalog_unit_id: null } as unknown as PlanDayRow;
    const built = planRangeToIcs([day], { from: "2026-12-07", to: "2026-12-13" }, "Plan", new Date("2026-12-05T10:00:00Z"), extra);
    expect(built?.eventCount).toBe(2);
    expect(built!.ics.indexOf("strength-id2")).toBeLessThan(built!.ics.indexOf("plan-d1"));
    // only strength sessions in an otherwise empty week still give a file
    expect(planRangeToIcs([], { from: "2026-12-07", to: "2026-12-13" }, "Plan", new Date(), extra)?.eventCount).toBe(1);
    // extra events outside the range are dropped
    expect(planRangeToIcs([], { from: "2026-12-14", to: "2026-12-20" }, "Plan", new Date(), extra)).toBeNull();
  });
});

describe("strengthDatedSessions (#2111)", () => {
  it("returns dated sessions in range with their items, skipping archived programs", async () => {
    const { store, repo, program, hip } = await seeded();
    const inDecember = await strengthDatedSessions(store, "2026-12-01", "2026-12-31");
    expect(inDecember.map((s) => s.plannedOn)).toEqual(["2026-12-10"]);
    expect(inDecember[0]?.items.map((i) => i.prescription.id)).toEqual([hip.id]);
    expect(strengthWeeksTable(inDecember, [], "2026-12-07", 2)).toEqual([{ planned: 1, done: 0 }, null]);

    await repo.logSet(hip.id, { set_no: 1 });
    await repo.logSet(hip.id, { set_no: 2 });
    await repo.setExerciseStatus(hip.id, "done");
    expect(strengthWeeksTable(await strengthDatedSessions(store, "2026-12-01", "2026-12-31"), [], "2026-12-07", 1)).toEqual([{ planned: 1, done: 1 }]);

    await repo.updateProgram(program.id, { status: "archived" });
    expect(await strengthDatedSessions(store, "2026-12-01", "2026-12-31")).toEqual([]);
  });
});

describe("strengthDayMinutes (#2103)", () => {
  it("is zero with the module off, minutes (planned) with it on, and the journal wins", async () => {
    const { store } = await seeded();
    expect(await strengthDayMinutes(store, "2026-12-10", [], false)).toEqual({ minutes: 0, source: "none" });
    const on = await strengthDayMinutes(store, "2026-12-10", [], true);
    expect(on.source).toBe("planned");
    expect(on.minutes).toBeGreaterThan(0);
    expect(await strengthDayMinutes(store, "2026-12-10", [{ local_date: "2026-12-10", sport: "strength", duration_s: 3000 }], true)).toEqual({ minutes: 50, source: "logged" });
    expect(await strengthDayMinutes(store, "2026-12-10", [{ local_date: "2026-12-10", sport: "strength", duration_s: 3000 }], false)).toEqual({ minutes: 0, source: "none" });
    expect(await strengthDayMinutes(store, "2026-12-11", [], true)).toEqual({ minutes: 0, source: "none" });
  });

  it("a failed read of the strength data leaves the day without module minutes instead of throwing", async () => {
    const broken = { ...memoryStore(), getItem: () => Promise.reject(new Error("storage unavailable")) };
    expect(await strengthDayMinutes(broken, "2026-12-10", [], true)).toEqual({ minutes: 0, source: "none" });
    expect(await strengthDayMinutes(broken, "2026-12-10", [{ local_date: "2026-12-10", sport: "strength", duration_s: 1800 }], true)).toEqual({ minutes: 30, source: "logged" });
  });

  it.each([
    ["Tuesday, recorded on Wednesday", "2026-12-01", "2026-12-02", ["2026-11-30", "2026-12-06"]],
    ["Sunday, recorded on Monday", "2026-12-06", "2026-12-07", ["2026-11-30", "2026-12-06"]],
  ])("a session planned on %s counts once, the same for one day and for a week", async (_name, planned, trained, [from, to]) => {
    const store = memoryStore();
    const repo = createStrengthRepo(store, { now: () => new Date(`${trained}T18:00:00Z`) });
    const program = await repo.createProgram({ title: "Siła", weeks: 1 });
    const session = await repo.addSession(program.id, 1, "A");
    const hip = await repo.addPrescription(session.id, { exercise: "hip thrust", reps_text: "8", sets: 2 });
    await repo.updateSession(session.id, { planned_on: planned });
    await repo.logSet(hip.id, { set_no: 1 });
    await repo.logSet(hip.id, { set_no: 2 });
    const journal = createActivitiesRepo(store);
    await journal.addManual({ started_at: `${trained}T17:00:00Z`, local_date: trained, sport: "strength", duration_s: 3000 });
    const all = await journal.list();
    const week = all.filter((a) => a.local_date >= from! && a.local_date <= to!);
    const inWeek = await strengthMinutesReader(store, true);
    for (const [day, expected] of [[planned, { minutes: 0, source: "none" }], [trained, { minutes: 50, source: "logged" }]] as const) {
      const own = all.filter((a) => a.local_date === day);
      expect(await strengthDayMinutes(store, day, own, true)).toEqual(expected);
      expect(inWeek(day, day <= to! ? week : own)).toEqual(expected);
    }
  });

  it("raises the kcal target only when minutes are passed in (module off = unchanged target)", async () => {
    const { store } = await seeded();
    const settings = { id: "s", user_id: "u", created_at: "", updated_at: null, sex: "male" as const, birth_year: 1990, height_cm: 180, weight_kg: 74, deficit_per_day: 0 };
    const base = { day: "2026-12-10", settings, profile: null, nutritionDay: null, planDays: null, activities: null, wellness: [] };
    const off = resolveNutritionDay({ ...base, strength: await strengthDayMinutes(store, "2026-12-10", [], false) });
    const on = resolveNutritionDay({ ...base, strength: await strengthDayMinutes(store, "2026-12-10", [], true) });
    expect(off.target?.kcal).toBe(resolveNutritionDay(base).target?.kcal);
    expect(off.strengthMin).toBe(0);
    expect(on.strengthMin).toBeGreaterThan(0);
    expect(on.strengthPlanned).toBe(true);
    expect(on.target!.kcal).toBeGreaterThan(off.target!.kcal);
  });

  it("a session written by a coach counts the same on the web and on the phone when the athlete never chose the module", async () => {
    const { store } = await seeded();
    const settings = { id: "s", user_id: "u", created_at: "", updated_at: null, sex: "male" as const, birth_year: 1990, height_cm: 180, weight_kg: 74, deficit_per_day: 0 };
    const target = async (modules: Parameters<typeof isStrengthOn>[0], fromCoach: boolean) =>
      resolveNutritionDay({
        day: "2026-12-10", settings, profile: null, nutritionDay: null, planDays: null, activities: null, wellness: [],
        strength: await strengthDayMinutes(store, "2026-12-10", [], isStrengthOn(modules, fromCoach)),
      }).target?.kcal;
    // Without a saved choice the web passes null, the phone the modules suggested by the account type.
    const [web, phone] = [await target(null, true), await target(defaultModules("both"), true)];
    expect(web).toBe(phone);
    expect(web!).toBeGreaterThan((await target(null, false))!);
  });
});
