import { describe, expect, it } from "vitest";
import { calendarTrainingFacts, trainedDates } from "./calendar-training";
import { createActivitiesRepo } from "./activities";
import { activeGoalEnergy, goalChangeOn, type GoalWeek, loadGoalWeek } from "./goal-energy";
import { createGoalsRepo } from "./goals";
import { createModulesRepo } from "./modules";
import { buildMonthlyExport, type ExportLabels } from "./monthly-export";
import { createNutritionRepo } from "./nutrition";
import { loadMonth } from "./nutrition-calendar-load";
import { createWellnessRepo } from "./wellness";
import { todayLocal } from "@wydolni/core/calendar";
import { type KeyValueStore, memoryStore } from "./store";
import { type AppModule, defaultModules, isStrengthOn } from "@wydolni/core/app-modules";
import { localCollection } from "./collection";
import { createStrengthRepo, type StrengthProgramRow } from "./strength";
import { planRangeToIcs } from "./plan-ics";
import type { PlanDayRow } from "./plan";
import { strengthWeeksTable } from "@wydolni/core/strength-weeks";
import { strengthCalendarDays, strengthDatedSessions, strengthDayMinutes, strengthIcsEvents, strengthLoadIn, strengthMinutesReader } from "./strength-calendar";
import { type NutritionDayInput, resolveNutritionDay } from "./nutrition-day";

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

describe("strength in the goal week and the monthly sheet", () => {
  async function withStrength(modules: AppModule[]) {
    const { store } = await seeded();
    await createModulesRepo(store).save(modules);
    const nutrition = createNutritionRepo(store);
    await nutrition.saveSettings({ sex: "male", birth_year: 1990, height_cm: 180, weight_kg: 74, deficit_per_day: 0 });
    await nutrition.addMeal({ day: "2026-12-10", meal_type: "lunch", name: "Obiad", kcal: 2000 });
    const journal = await nutrition.activitiesFor("2026-12-10");
    const day = resolveNutritionDay({
      day: "2026-12-10",
      settings: await nutrition.getSettings(),
      profile: await nutrition.profileBody(),
      nutritionDay: null,
      planDays: await nutrition.planDaysFor("2026-12-10"),
      activities: journal,
      wellness: [],
      week: await nutrition.weekFor("2026-12-10"),
      strength: await strengthDayMinutes(store, "2026-12-10", journal, modules.includes("strength")),
    });
    return { store, dayCard: day };
  }

  const labels = new Proxy({}, { get: (_, group) => (group === "offSource" || group === "ownSource" ? "" : (key: string) => key) }) as ExportLabels;
  const sheetTarget = async (store: KeyValueStore) => {
    const [, body] = (await buildMonthlyExport(store, "2026-12", labels)).sheets;
    const column = body!.columns.findIndex((c) => c.header === "targetKcal");
    const row = body!.rows.find((r) => (r[0] as { date: string }).date === "2026-12-10")!;
    return row[column];
  };

  it("uses the target of the day card, with the strength session counted", async () => {
    const on = await withStrength(["running", "strength"]);
    const off = await withStrength(["running"]);
    expect(on.dayCard.target!.kcal).toBeGreaterThan(off.dayCard.target!.kcal);
    expect(await sheetTarget(on.store)).toBe(Math.round(on.dayCard.target!.kcal));
    expect(await sheetTarget(off.store)).toBe(Math.round(off.dayCard.target!.kcal));

    const target = (week: GoalWeek) => resolveNutritionDay({ ...week.days.find((d) => d.day === "2026-12-10")!, steps: null }).target!.kcal;
    expect(target(await loadGoalWeek(on.store, "2026-12-10"))).toBe(on.dayCard.target!.kcal);
    expect(target(await loadGoalWeek(off.store, "2026-12-10"))).toBe(off.dayCard.target!.kcal);
  });

  it("counts a plan written by a coach when the athlete did not choose the module, as the day card does", async () => {
    const { store, dayCard } = await withStrength(["running"]);
    const programs = localCollection<StrengthProgramRow>(store, "strength_programs");
    for (const p of await programs.list()) await programs.update(p.id, { author_id: "coach-1" });
    const on = resolveNutritionDay({
      day: "2026-12-10", settings: await createNutritionRepo(store).getSettings(), profile: null, nutritionDay: null, planDays: null, activities: null, wellness: [],
      strength: await strengthDayMinutes(store, "2026-12-10", [], isStrengthOn(["running"], true)),
    }).target!.kcal;
    expect(on).toBeGreaterThan(dayCard.target!.kcal);
    expect(await sheetTarget(store)).toBe(Math.round(on));
    expect(resolveNutritionDay((await loadGoalWeek(store, "2026-12-10")).days.find((d) => d.day === "2026-12-10")!).target!.kcal).toBe(on);
  });

  it("the sheet and the calendar spread the goal deficit like the day card when a long run has no plan", async () => {
    const { store } = await withStrength(["running"]);
    const nutrition = createNutritionRepo(store);
    const wellness = createWellnessRepo(store);
    for (let i = 1; i <= 10; i++) await wellness.saveDay(`2026-12-${String(i).padStart(2, "0")}`, { weight_kg: 74 });
    await createGoalsRepo(store).saveWeight({ direction: "lose", startKg: 74, targetKg: 73, ratePctPerWeek: 0.25, heightCm: 180, ageYears: 36, startDate: "2026-11-30" });
    await createActivitiesRepo(store).addManual({ started_at: "2026-12-12T08:00:00Z", local_date: "2026-12-12", sport: "run", duration_s: 7200, distance_m: 22_000 });
    const goal = await activeGoalEnergy(store, todayLocal());
    const input: NutritionDayInput = {
      day: "2026-12-10",
      settings: await nutrition.getSettings(),
      profile: null,
      nutritionDay: null,
      planDays: null,
      activities: await nutrition.activitiesFor("2026-12-10"),
      wellness: await wellness.range("2026-11-01", "2026-12-10"),
      goalKcalChange: goalChangeOn(goal, "2026-12-10"),
      goalFrom: goal!.from,
      week: await nutrition.weekFor("2026-12-10"),
    };
    const card = resolveNutritionDay(input);
    // the longer deficit is not hidden by the calorie floor
    expect(card.target!.kcal).toBeLessThan(resolveNutritionDay({ ...input, week: undefined }).target!.kcal);
    expect(await sheetTarget(store)).toBe(Math.round(card.target!.kcal));
    const month = await loadMonth({ store, nutrition, wellness }, "2026-12-10", true, "2026-12-23");
    expect(month.weeks.flat().find((d) => d.date === "2026-12-10")!.targetKcal).toBe(Math.round(card.target!.kcal));
  });
});
