// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { exerciseByKey } from "@wydolni/core/strength-catalog";
import { memoryStore, type KeyValueStore } from "@wydolni/data";
import { createStrengthRepo } from "@wydolni/data/strength";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { equipmentLabel, muscleLabel, otherNames } from "./exercise-labels";

// "Add to plan" on an exercise page against the real repository on an in-memory store: whose plan may be changed, and
// that undo never deletes a logged result.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const state = vi.hoisted(() => ({ store: null as KeyValueStore | null, coach: false }));
vi.mock("@/lib/modules", () => ({ useModules: () => null }));
vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("./data", async () => {
  const { createStrengthRepo: create } = await import("@wydolni/data/strength");
  return {
    strengthRepo: () => {
      const repo = create(state.store!);
      const listPrograms: typeof repo.listPrograms = async () => (await repo.listPrograms()).map((p) => (state.coach ? { ...p, authorId: "coach" } : p));
      return { ...repo, listPrograms };
    },
  };
});

const { ExerciseDetail } = await import("./ExerciseDetail");
const plank = exerciseByKey("plank")!;
let host: HTMLDivElement;
let root: Root;

beforeEach(async () => {
  state.store = memoryStore();
  state.coach = false;
  const repo = createStrengthRepo(state.store);
  const program = await repo.createProgram({ title: "Siła", weeks: 1 });
  await repo.addSession(program.id, 1, "A");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const press = async (name: string) => {
  const button = [...host.querySelectorAll("button")].find((b) => b.textContent === name);
  if (!button) throw new Error(`no button ${name}: ${host.textContent}`);
  await act(async () => button.click());
  await settle();
};
const show = async () => {
  await act(async () => root.render(<ExerciseDetail exercise={plank} />));
  await settle();
};
const planned = async () => {
  const repo = createStrengthRepo(state.store!);
  const [program] = await repo.listPrograms();
  return (await repo.load(program!.id))!.sessions.flatMap((s) => s.items);
};

describe("ExerciseDetail: add to plan", () => {
  it("adds the catalogue exercise and undo takes it out", async () => {
    await show();
    await press("Dodaj");
    expect((await planned()).length).toBe(1);
    expect(JSON.stringify(await planned())).toContain('"catalogKey":"plank"');
    await press("Cofnij");
    expect(await planned()).toEqual([]);
    expect(host.textContent).toContain("Usunięto z planu.");
  });

  it("keeps the exercise when a set was logged before undo", async () => {
    await show();
    await press("Dodaj");
    const repo = createStrengthRepo(state.store!);
    const [program] = await repo.listPrograms();
    const id = (await repo.load(program!.id))!.sessions[0]!.items[0]!.prescription.id;
    await repo.logSet(id, { set_no: 1, reps_done: 30, done: true });
    await press("Cofnij");
    expect((await planned()).length).toBe(1);
    expect(host.textContent).toContain("Masz już zapis tego ćwiczenia");
  });

  it("offers no change to a plan written by a coach", async () => {
    state.coach = true;
    await show();
    expect(host.textContent).toContain("Twój plan układa trener.");
    expect([...host.querySelectorAll("button")].map((b) => b.textContent)).not.toContain("Dodaj");
  });
});

describe("exercise labels", () => {
  it("names no muscle for mobility work and says when equipment is optional", () => {
    expect(muscleLabel({ muscle: "mobility" })).toBeNull();
    expect(equipmentLabel({ equipment: ["bodyweight"] })).toBe("Bez sprzętu");
    expect(equipmentLabel({ equipment: ["dumbbell", "bodyweight"] })).toBe("Hantle (też bez sprzętu)");
  });

  it("does not repeat the exercise's own names among the other names", () => {
    expect(otherNames({ namePl: "Deska", nameEn: "Plank", aliases: ["plank", "deska przodem", "Deska przodem"] })).toEqual(["deska przodem"]);
  });
});
