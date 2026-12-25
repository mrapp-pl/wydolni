// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createStrengthRepo } from "@wydolni/data/strength";
import { memoryStore } from "@wydolni/data/store";
import { StrengthEditor } from "./StrengthEditor";
import { strengthRepo } from "./data";
import type { EditorScope, EditorSource } from "./editorSource";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(scope?: EditorScope): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<StrengthEditor scope={scope} />));
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  return host;
}

const click = async (el: Element | undefined) => {
  if (!el) throw new Error("missing element");
  await act(async () => { (el as HTMLElement).click(); await new Promise((r) => setTimeout(r, 30)); });
};
const button = (host: HTMLElement, text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === text);

/** The athlete's plan lives in its own store; the editor must write there and never into the coach's own plan. */
async function athleteScope(options: { denyWrites?: boolean } = {}) {
  const repo = createStrengthRepo(memoryStore());
  const program = await repo.createProgram({ title: "Plan podopiecznego", weeks: 1 });
  const session = await repo.addSession(program.id, 1, "A");
  await repo.addPrescription(session.id, { exercise: "hip thrust", reps_text: "8+8", sets: 3, load_text: "40kg" });
  const deny = () => { throw new Error("no_access"); };
  const source: EditorSource = options.denyWrites
    ? { ...repo, addSession: deny, addPrescription: deny, copyWeek: deny, updatePrescription: deny, updateProgram: deny }
    : repo;
  return { repo, scope: { source, athleteId: "athlete-1" } satisfies EditorScope };
}

describe("StrengthEditor with an injected source (#2090)", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => { document.body.innerHTML = ""; });

  it("opens the athlete's plan, writes to it, and leaves the coach's own plan untouched", async () => {
    const { repo, scope } = await athleteScope();
    const host = await render(scope);
    expect(host.textContent).toContain("Układasz plan podopiecznego");
    expect((host.querySelector("input[value='hip thrust']") as HTMLInputElement | null)?.value).toBe("hip thrust");

    await click(button(host, "Dodaj tydzień"));
    const [program] = await repo.listPrograms();
    const loaded = await repo.load(program!.id);
    expect(loaded?.sessions.map((s) => s.session.week)).toEqual([1, 2]);
    expect(await strengthRepo().listPrograms()).toEqual([]);
  });

  it("copies a week with progression into the athlete's plan", async () => {
    const { repo, scope } = await athleteScope();
    const host = await render(scope);
    await click(button(host, "Kopiuj tydzień"));
    const inputs = host.querySelectorAll<HTMLInputElement>("input[inputmode='decimal']");
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      set.call(inputs[0], "1");
      inputs[0]!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(button(host, "Utwórz tydzień 2"));
    const [program] = await repo.listPrograms();
    const week2 = (await repo.load(program!.id))?.sessions.find((s) => s.session.week === 2);
    expect(week2?.items[0]?.prescription).toMatchObject({ exercise: "hip thrust", repsText: "9+9" });
  });

  it("shows a message instead of throwing when the write is refused (revoked or read-only link)", async () => {
    const { scope } = await athleteScope({ denyWrites: true });
    const host = await render(scope);
    await click(button(host, "Dodaj tydzień"));
    expect(host.textContent).toContain("Nie udało się zapisać");
  });

  it("a training or exercise the athlete has already logged stays, with the real reason", async () => {
    const { repo, scope } = await athleteScope();
    const [program] = await repo.listPrograms();
    const item = (await repo.load(program!.id))!.sessions[0]!.items[0]!;
    await repo.logSet(item.prescription.id, { set_no: 1, reps_done: 8 });
    const host = await render(scope);
    await click(button(host, "Usuń trening"));
    expect(host.querySelector("dialog[open]")).toBeNull();
    expect(host.textContent).toContain("sportowiec zapisał już wykonanie");
    const row = host.querySelector("[data-grid] li")!;
    await click([...row.querySelectorAll("button")].find((b) => b.textContent?.trim().startsWith("Usuń")));
    expect((await repo.load(program!.id))!.sessions[0]!.items).toHaveLength(1);
    expect(host.textContent).not.toContain("mógł cofnąć dostęp");
  });

  it("does not offer the spreadsheet import in an athlete's plan, but does in the own plan", async () => {
    const { scope } = await athleteScope();
    expect((await render(scope)).textContent).not.toContain("Import");
    document.body.innerHTML = "";
    await strengthRepo().createProgram({ title: "Mój", weeks: 1 });
    expect((await render()).textContent).toContain("Import");
  });
});
