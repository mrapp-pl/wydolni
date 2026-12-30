// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { addDays, daysBetween, startOfWeek, todayLocal } from "@wydolni/core/calendar";
import { READY_PLAN_IDS, readyPlan } from "@wydolni/core/strength-ready-plans";
import { placeReadySessions, scheduleReadyPlan } from "@wydolni/core/strength-ready-days";
import { memoryStore, type KeyValueStore } from "@wydolni/data";
import { createPlanRepo } from "@wydolni/data/plan";
import { createRacesRepo } from "@wydolni/data/races";
import { createStrengthRepo } from "@wydolni/data/strength";
import { freeTitle, toWholePlan } from "@wydolni/data/strength-ready-save";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { noteText } from "./readyPlanSave";

// Ready strength plans against the real repositories on an in-memory store: what gets saved, that an existing plan is
// left alone, that a failed save leaves nothing, and that undo keeps logged sets.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const state = vi.hoisted(() => ({ store: null as KeyValueStore | null, coach: false, failing: false }));
vi.mock("@/lib/data", () => ({ getStore: () => state.store }));
vi.mock("@/lib/modules", () => ({ useModules: () => null }));
vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("@/components/plan/data", async (original) => {
  const { createPlanRepo: plan } = await import("@wydolni/data/plan");
  const { createRacesRepo: races } = await import("@wydolni/data/races");
  return { ...(await original<object>()), repos: () => ({ plan: plan(state.store!), races: races(state.store!) }) };
});
vi.mock("./data", async () => {
  const { createStrengthRepo: create } = await import("@wydolni/data/strength");
  return {
    strengthRepo: () => {
      const repo = create(state.store!);
      const listPrograms: typeof repo.listPrograms = async () => (await repo.listPrograms()).map((p) => (state.coach ? { ...p, authorId: "coach" } : p));
      const load: typeof repo.load = async (id) => {
        const p = await repo.load(id);
        return p && state.coach ? { ...p, program: { ...p.program, authorId: "coach" } } : p;
      };
      const insertMany = state.failing ? async () => { throw new Error("offline"); } : repo.prescriptions.insertMany;
      return { ...repo, listPrograms, load, prescriptions: { ...repo.prescriptions, insertMany } };
    },
  };
});

const { ReadyPlans } = await import("./ReadyPlans");
const TODAY = todayLocal();
const strength = () => createStrengthRepo(state.store!);
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  state.store = memoryStore();
  state.coach = false;
  state.failing = false;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });
const show = async () => {
  await act(async () => root.render(<ReadyPlans />));
  await settle();
};
const press = async (name: string) => {
  const button = [...host.querySelectorAll("button")].find((b) => b.textContent === name);
  if (!button) throw new Error(`no button ${name}: ${host.textContent}`);
  await act(async () => button.click());
  await settle();
};
const pick = async (name: string) => {
  const label = [...host.querySelectorAll("label")].find((l) => l.textContent?.startsWith(name) && l.querySelector("input[type=radio]"));
  if (!label) throw new Error(`no option ${name}`);
  await act(async () => label.querySelector("input")!.click());
};
const plans = async () => {
  const repo = strength();
  return Promise.all((await repo.listPrograms()).map(async (p) => (await repo.load(p.id))!));
};

describe("ReadyPlans", () => {
  it("saves the previewed plan as an ordinary own plan, linked to the catalogue, with own films and notes", async () => {
    await strength().importLibrary([{ name: "Martwy ciąg na jednej nodze", videoUrl: "https://example.com/rdl", group: "", catalogKey: "single-leg-rdl" }]);
    await show();
    expect(host.textContent).toContain("Siła w domu");
    await press("Zacznij ten plan");
    const [saved] = await plans();
    expect(saved!.program).toMatchObject({ title: "Siła w domu", weeks: 8, startsOn: TODAY });
    expect(saved!.sessions).toHaveLength(16);
    const first = saved!.sessions[0]!;
    expect(first.items.every((i) => i.prescription.catalogKey !== null && i.prescription.loadText === "")).toBe(true);
    expect(first.items[0]!.prescription.coachComment).toContain("rozgrzewki");
    expect(first.items.find((i) => i.prescription.catalogKey === "single-leg-rdl")!.prescription.videoUrl).toBe("https://example.com/rdl");
    expect(host.textContent).toContain("Plan „Siła w domu” zapisany");
    expect([...host.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual([`/app/silownia?plan=${saved!.program.id}`, `/app/trener/silowy?plan=${saved!.program.id}`]);
  });

  it("answers change the plan; the race season question is only for those who train", async () => {
    await show();
    expect(host.textContent).not.toContain("Na jaki czas?");
    await pick("Na siłowni");
    expect(host.textContent).toContain("Siłownia: pierwsze kroki");
    await pick("Ćwiczę regularnie");
    expect(host.textContent).toContain("Siłownia: dla ćwiczących regularnie");
    await pick("Sezon startów");
    expect(host.textContent).toContain("Siła w sezonie startów");
    await pick("Dopiero zaczynam");
    expect(host.textContent).toContain("Siłownia: pierwsze kroki");
  });

  it("keeps away from hard runs and the race of the user's own calendar", async () => {
    const monday = startOfWeek(TODAY);
    const run = createPlanRepo(state.store!);
    for (let d = 0; d < 70; d++) {
      const unit = [null, "V1", "E1", null, "E1", null, "D1"][d % 7];
      if (unit) await run.add({ day: addDays(monday, d), unit });
    }
    const race = addDays(monday, 34);
    await createRacesRepo(state.store!).add({ name: "Bieg jesienny", raceDate: race, distanceKm: 10, priority: "A" });
    await show();
    expect(host.textContent).toContain("Dzień mocnego biegu");
    await press("Zacznij ten plan");
    for (const { session } of (await plans())[0]!.sessions) {
      const day = daysBetween(monday, session.plannedOn!) % 7;
      expect([0, 5, 6]).not.toContain(day); // the day before the intervals, before the long run and the long run itself
      const left = daysBetween(session.plannedOn!, race);
      expect(left > 3 || left < -1).toBe(true);
    }
  });

  it("an existing plan stays untouched: the new one starts after it, or next to it when the user says so", async () => {
    const repo = strength();
    const old = await repo.createProgram({ title: "Siła w domu", weeks: 1 });
    const session = await repo.addSession(old.id, 1, "A");
    await repo.addPrescription(session.id, { exercise: "Przysiad", reps_text: "5", sets: 3 });
    const last = addDays(TODAY, 9);
    await repo.updateSession(session.id, { planned_on: last });
    const before = await repo.load(old.id);
    await show();
    expect(host.textContent).toContain("Masz już plan „Siła w domu”");
    expect(host.querySelector("input[type=date]")).toBeNull();
    await press("Zacznij ten plan");
    const [kept, added] = await plans();
    expect(kept).toEqual(before);
    expect(added!.program).toMatchObject({ title: "Siła w domu (2)", startsOn: addDays(last, 1) });
    expect(added!.sessions.every((s) => s.session.plannedOn! > last)).toBe(true);
    await press("Cofnij");
    expect(await plans()).toEqual([before]);
    await pick("Teraz, oba naraz");
    expect(host.querySelector("input[type=date]")).not.toBeNull();
    await press("Zacznij ten plan");
    expect((await plans())[1]!.program.startsOn).toBe(TODAY);
  });

  it("a coach's plan without dates: the new one goes next to it and the coach is mentioned", async () => {
    state.coach = true;
    const repo = strength();
    const old = await repo.createProgram({ title: "Od trenera", weeks: 1 });
    await repo.addPrescription((await repo.addSession(old.id, 1, "A")).id, { exercise: "Przysiad", sets: 3 });
    await show();
    expect(host.textContent).toContain("Ten plan układa trener");
    expect(host.textContent).not.toContain("Kiedy zacząć nowy plan?");
  });

  it("a failed save says so, leaves nothing and can be repeated", async () => {
    state.failing = true;
    await show();
    await press("Zacznij ten plan");
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Nic nie zostało dodane");
    expect(await strength().programs.list()).toEqual([]);
    expect(await strength().sessions.list()).toEqual([]);
    state.failing = false;
    await press("Zacznij ten plan");
    expect(await plans()).toHaveLength(1);
  });

  it("undo removes the plan, but never one with a logged set", async () => {
    await show();
    await press("Zacznij ten plan");
    await press("Cofnij");
    expect(await plans()).toEqual([]);
    expect(host.textContent).toContain("Cofnięte.");
    await press("Zacznij ten plan");
    const [saved] = await plans();
    await strength().logSet(saved!.sessions[0]!.items[0]!.prescription.id, { set_no: 1, reps_done: 10 });
    await press("Cofnij");
    expect(host.textContent).toContain("Masz już zapis w tym planie");
    expect((await plans())[0]!.sessions[0]!.items[0]!.log?.sets).toHaveLength(1);
  });

  it("two days next to each other cannot be saved", async () => {
    await show();
    await pick("Wybiorę dni");
    const second = host.querySelectorAll("select")[1]!;
    await act(async () => {
      second.value = "2";
      second.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(host.textContent).toContain("co najmniej jeden dzień przerwy");
    expect([...host.querySelectorAll("button")].find((b) => b.textContent === "Zacznij ten plan")!.disabled).toBe(true);
  });
});

describe("ready plan rows", () => {
  it("fit the account's limits and never name kilograms", () => {
    for (const id of READY_PLAN_IDS) {
      const plan = readyPlan(id);
      const { days } = placeReadySessions({ start: "2027-01-04", weeks: plan.weeks, runs: [], weekdays: null });
      const whole = toWholePlan(plan, scheduleReadyPlan(plan, days), "Plan", "2027-01-04", [], noteText);
      for (const item of whole.sessions.flatMap((s) => s.items)) {
        expect(item.exercise.length).toBeLessThanOrEqual(120);
        expect((item.coach_comment ?? "").length).toBeLessThanOrEqual(1000);
        expect(item.coach_comment).not.toMatch(/strength\.ready|\d\s*kg/);
      }
    }
  });
  it("numbers a repeated name", () => {
    const numbered = (n: number) => `Siła (${n})`;
    expect(freeTitle("Siła", [], numbered)).toBe("Siła");
    expect(freeTitle("Siła", ["Siła", "Siła (2)"], numbered)).toBe("Siła (3)");
  });
});
