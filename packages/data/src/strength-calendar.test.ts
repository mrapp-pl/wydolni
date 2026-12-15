import { describe, expect, it } from "vitest";
import { calendarTrainingFacts } from "./calendar-training";
import { memoryStore } from "./store";
import { createStrengthRepo } from "./strength";
import { strengthCalendarDays, strengthLoadIn, strengthSessions } from "./strength-calendar";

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

describe("strengthSessions (#2101)", () => {
  it("returns every session of non-archived programs with its exercises", async () => {
    const { store, repo, program } = await seeded();
    const sessions = await strengthSessions(store);
    expect(sessions.map((s) => s.session.plannedOn).sort()).toEqual(["2026-12-10", "2027-01-20"]);
    expect(sessions.find((s) => s.session.plannedOn === "2026-12-10")?.items).toHaveLength(1);
    await repo.updateProgram(program.id, { status: "archived" });
    expect(await strengthSessions(store)).toEqual([]);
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
