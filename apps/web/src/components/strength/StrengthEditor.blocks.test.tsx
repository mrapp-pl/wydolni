// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createStrengthRepo, programForAthlete } from "@wydolni/data/strength";
import { memoryStore } from "@wydolni/data/store";
import { StrengthEditor } from "./StrengthEditor";
import type { EditorScope } from "./editorSource";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const wait = () => new Promise((r) => setTimeout(r, 30));
const button = (host: HTMLElement, text: string | RegExp) =>
  [...host.querySelectorAll("button")].find((b) => (typeof text === "string" ? b.textContent?.trim() === text : text.test(b.textContent ?? "")));
async function click(el: Element | undefined) {
  if (!el) throw new Error("missing element");
  await act(async () => { (el as HTMLElement).click(); await wait(); });
}

async function setup() {
  const repo = createStrengthRepo(memoryStore());
  const program = await repo.createProgram({ title: "Plan", weeks: 2 });
  const a = await repo.addSession(program.id, 1, "A");
  await repo.addPrescription(a.id, { exercise: "Hip thrust", reps_text: "8+8", sets: 3, rir: "rir2", tempo: "2011", rest_text: "(30s)150s", load_text: "40kg", coach_comment: "wolno w dół" });
  await repo.addPrescription(a.id, { exercise: "Pallof press", reps_text: "12", sets: 2 });
  const b = await repo.addSession(program.id, 2, "A");
  await repo.addPrescription(b.id, { exercise: "Przysiad", reps_text: "6", sets: 2 });
  const scope: EditorScope = { source: repo, athleteId: "athlete-1" };
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<StrengthEditor scope={scope} />));
  await act(async () => { await wait(); });
  return { repo, program, host };
}

describe("StrengthEditor: a new exercise", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => { document.body.innerHTML = ""; });

  it("“Dodaj ćwiczenie” puts the cursor in the name of the new row; the athlete does not see it before it has a name", async () => {
    const { repo, program, host } = await setup();
    await click(button(host, "Dodaj ćwiczenie"));
    const names = host.querySelectorAll<HTMLInputElement>('input[data-field="exercise"]');
    expect(names).toHaveLength(3);
    expect(document.activeElement).toBe(names[2]);
    const loaded = (await repo.load(program.id))!;
    expect(loaded.sessions[0]!.items).toHaveLength(3);
    expect(programForAthlete(loaded).sessions[0]!.items.map((i) => i.prescription.exercise)).toEqual(["Hip thrust", "Pallof press"]);
    // a session with nothing to train is not offered at all
    const empty = await repo.addSession(program.id, 3, "A");
    await repo.addPrescription(empty.id, { exercise: "", reps_text: "", sets: 2 });
    const later = (await repo.load(program.id))!;
    expect(programForAthlete(later).sessions).toHaveLength(later.sessions.length - 1);
  });
});

describe("StrengthEditor: reusable blocks (#2272)", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => { document.body.innerHTML = ""; });

  it("saves the ticked rows as a block and inserts it into another week with identical rows", async () => {
    const { repo, program, host } = await setup();
    const boxes = host.querySelectorAll<HTMLInputElement>("input[data-select-row]");
    expect(boxes).toHaveLength(2);
    await click(boxes[0]);
    await click(boxes[1]);
    await click(button(host, "Zapisz jako zestaw (2)"));
    const name = host.querySelector<HTMLInputElement>('input[maxlength="60"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "Pośladki");
      name.dispatchEvent(new Event("input", { bubbles: true }));
      await wait();
    });
    await click(button(host, "Zapisz zestaw"));
    expect(host.textContent).toContain("Zapisano zestaw „Pośladki” (ćwiczeń: 2).");

    await click(button(host, "Tydzień 2"));
    await click(button(host, "Wstaw zestaw"));
    await click(button(host, /Wstaw „Pośladki” \(ćwiczeń: 2\)/));

    const loaded = await repo.load(program.id);
    const week2 = loaded!.sessions.find((s) => s.session.week === 2)!.items.map((i) => i.prescription);
    expect(week2.map((r) => r.exercise)).toEqual(["Przysiad", "Hip thrust", "Pallof press"]);
    const week1 = loaded!.sessions.find((s) => s.session.week === 1)!.items.map((i) => i.prescription);
    const copy = week2[1]!;
    for (const f of ["repsText", "sets", "rir", "tempo", "restText", "loadText", "coachComment"] as const) expect(copy[f]).toEqual(week1[0]![f]);
  });

  it("inserts at the start when asked", async () => {
    const { repo, program, host } = await setup();
    await click(host.querySelectorAll<HTMLInputElement>("input[data-select-row]")[1]);
    await click(button(host, "Zapisz jako zestaw (1)"));
    const name = host.querySelector<HTMLInputElement>('input[maxlength="60"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "Core");
      name.dispatchEvent(new Event("input", { bubbles: true }));
      await wait();
    });
    await click(button(host, "Zapisz zestaw"));
    await click(button(host, "Wstaw zestaw"));
    const select = host.querySelector<HTMLSelectElement>("select")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, "0");
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await wait();
    });
    await click(button(host, /Wstaw „Core”/));
    const week1 = (await repo.load(program.id))!.sessions.find((s) => s.session.week === 1)!.items.map((i) => i.prescription.exercise);
    expect(week1).toEqual(["Pallof press", "Hip thrust", "Pallof press"]);
  });

  it("refuses an empty name", async () => {
    const { host } = await setup();
    await click(host.querySelectorAll<HTMLInputElement>("input[data-select-row]")[0]);
    await click(button(host, "Zapisz jako zestaw (1)"));
    await click(button(host, "Zapisz zestaw"));
    expect(host.querySelector('[role="alert"]')?.textContent).toBe("Wpisz nazwę zestawu.");
  });
});
