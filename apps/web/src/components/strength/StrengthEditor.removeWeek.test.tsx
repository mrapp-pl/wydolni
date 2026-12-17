// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createStrengthRepo } from "@wydolni/data/strength";
import { memoryStore } from "@wydolni/data/store";
import { StrengthEditor } from "./StrengthEditor";
import type { EditorScope } from "./editorSource";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const wait = () => new Promise((r) => setTimeout(r, 30));
const button = (host: HTMLElement, text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === text);
async function click(el: Element | undefined) {
  if (!el) throw new Error("missing element");
  await act(async () => { (el as HTMLElement).click(); await wait(); });
}

/** Three weeks, one training each, one exercise per training. */
async function setup(logWeek?: number) {
  const repo = createStrengthRepo(memoryStore());
  const program = await repo.createProgram({ title: "Plan", weeks: 3 });
  for (const week of [1, 2, 3]) {
    const session = await repo.addSession(program.id, week, "A");
    const rx = await repo.addPrescription(session.id, { exercise: `ćwiczenie ${week}`, reps_text: "8", sets: 2 });
    if (week === logWeek) await repo.logSet(rx.id, { set_no: 1 });
  }
  const scope: EditorScope = { source: repo, athleteId: "athlete-1" };
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<StrengthEditor scope={scope} />));
  await act(async () => { await wait(); });
  return { repo, program, host };
}

describe("StrengthEditor: remove a whole week (#2253)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    // jsdom has no modal <dialog>: emulate open/close so the confirmation's buttons stay reachable.
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute("open"); };
  });
  afterEach(() => { document.body.innerHTML = ""; });

  it("asks with the counts, removes the week and renumbers the later ones", async () => {
    const { repo, program, host } = await setup();
    await click(button(host, "Tydzień 2"));
    await click(button(host, "Usuń tydzień"));
    expect(document.body.textContent).toContain("Usunąć tydzień 2 razem z treningami (1) i ćwiczeniami (1)?");
    await click([...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Usuń" && b !== button(host, "Usuń tydzień")));
    const loaded = await repo.load(program.id);
    expect(loaded?.sessions.map((s) => [s.session.week, s.items[0]?.prescription.exercise])).toEqual([[1, "ćwiczenie 1"], [2, "ćwiczenie 3"]]);
    expect(loaded?.program.weeks).toBe(2);
    expect(button(host, "Tydzień 3")).toBeUndefined();
  });

  it("is disabled with an explanation for a week that has athlete logs", async () => {
    const { repo, program, host } = await setup(2);
    await click(button(host, "Tydzień 2"));
    const remove = button(host, "Usuń tydzień") as HTMLButtonElement;
    expect(remove.disabled).toBe(true);
    expect(host.textContent).toContain("Tygodnia 2 nie można usunąć");
    expect((await repo.load(program.id))?.sessions).toHaveLength(3);
  });
});
