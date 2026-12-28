// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveModules } from "@/lib/modules";
import { AthleteSession } from "./AthleteSession";
import { localCollection } from "@wydolni/data/collection";
import type { StrengthProgramRow } from "@wydolni/data/strength";
import { getStore } from "@/lib/data";
import { strengthRepo } from "./data";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const account = vi.hoisted(() => ({ status: "disabled" as "disabled" | "signedIn" }));
vi.mock("@/lib/account", () => ({ useAccount: () => (account.status === "signedIn" ? { status: "signedIn", userId: "u", email: null } : { status: "disabled" }) }));

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });

async function render(): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<AthleteSession />));
  await settle();
  return host;
}

async function seed(optionalOnly: boolean) {
  const repo = strengthRepo();
  const program = await repo.createProgram({ title: "Siła zimą", weeks: 1 });
  const a = await repo.addSession(program.id, 1, "A");
  await repo.addPrescription(a.id, { exercise: "clamshells", reps_text: "12", sets: 3, optional: optionalOnly });
}

describe("AthleteSession screen (#2259)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveModules(["running", "strength"]);
    account.status = "disabled";
  });
  afterEach(() => { document.body.innerHTML = ""; });

  it("shows the local-storage note in local mode only", async () => {
    await seed(false);
    const local = await render();
    expect(local.textContent).toContain("Zapisy zostają na tym urządzeniu.");
    document.body.innerHTML = "";
    account.status = "signedIn";
    const signed = await render();
    expect(signed.textContent).toContain("Zrobione ćwiczenia: 0 z 1");
    expect(signed.textContent).not.toContain("Zapisy zostają na tym urządzeniu.");
  });

  it("replaces the empty bar with a line when only optional exercises are left", async () => {
    await seed(true);
    const host = await render();
    expect(host.textContent).toContain("Tylko ćwiczenia opcjonalne");
    expect(host.textContent).not.toContain("0 z 0");
  });

  it("puts the coach line in the same block as the title, left of the actions (desktop header)", async () => {
    const repo = strengthRepo();
    const program = await repo.createProgram({ title: "Siła zimą", weeks: 1 });
    const a = await repo.addSession(program.id, 1, "A");
    await repo.addPrescription(a.id, { exercise: "clamshells", reps_text: "12", sets: 3 });
    await localCollection<StrengthProgramRow>(getStore(), "strength_programs").update(program.id, { author_id: "coach-1" });
    const host = await render();
    const line = [...host.querySelectorAll("p")].find((p) => p.textContent === "Plan od trenera");
    const title = [...host.querySelectorAll("p")].find((p) => p.textContent === "Siła zimą");
    expect(line).toBeDefined();
    expect(line?.parentElement).toBe(title?.parentElement);
    expect(line?.parentElement?.className).toContain("min-w-0");
  });

  it("shows the accessory checklist, not the empty state, when the week has only accessory lines", async () => {
    const repo = strengthRepo();
    const program = await repo.createProgram({ title: "Siła zimą", weeks: 1 });
    await repo.addAccessory(program.id, 1, "clamshells 3x12 na stronę");
    const host = await render();
    expect(host.querySelector('[aria-label="Zaznacz jako zrobione: clamshells"]')).not.toBeNull();
    expect(host.textContent).not.toContain("Ten trening nie ma jeszcze ćwiczeń.");
  });
});
