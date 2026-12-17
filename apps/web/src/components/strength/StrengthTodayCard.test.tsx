// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import { saveModules } from "@/lib/modules";
import { StrengthTodayCard } from "./StrengthTodayCard";
import { strengthRepo } from "./data";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

async function render(): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<StrengthTodayCard />));
  await settle();
  return host;
}

const button = (host: HTMLElement, text: string) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent?.startsWith(text)) as HTMLButtonElement | undefined;

/** One program, session A dated two days ago with nothing logged, session B later. */
async function seed(logged = false) {
  const today = todayLocal();
  const repo = strengthRepo();
  const program = await repo.createProgram({ title: "Siła zimą", weeks: 1 });
  const a = await repo.addSession(program.id, 1, "A");
  await repo.updateSession(a.id, { planned_on: addDays(today, -2) });
  const rx = await repo.addPrescription(a.id, { exercise: "przysiad", reps_text: "8", sets: 3 });
  const b = await repo.addSession(program.id, 1, "B");
  await repo.updateSession(b.id, { planned_on: addDays(today, 5) });
  await repo.addPrescription(b.id, { exercise: "wiosłowanie", reps_text: "10", sets: 3 });
  if (logged) await repo.logSet(rx.id, { set_no: 1 });
  return { today, a, repo };
}

describe("MissedStrengthCard (#2112)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveModules(["running", "strength"]);
  });
  afterEach(() => { document.body.innerHTML = ""; });

  it("proposes today for a missed session, moves it, and undo puts it back", async () => {
    const { today, a, repo } = await seed();
    const host = await render();
    expect(host.textContent).toContain("Opuszczony trening siłowy");
    expect(host.textContent).toContain("Tydz. 1 · Trening A");
    const move = button(host, "Przenieś na dziś");
    expect(move).toBeDefined();

    await act(async () => { move!.click(); });
    await settle();
    expect((await repo.load(a.program_id))?.sessions.find((s) => s.session.id === a.id)?.session.plannedOn).toBe(today);
    expect(host.textContent).toContain("Przeniesiono: Tydz. 1 · Trening A na dziś.");
    expect(host.textContent).toContain("Dziś trening siłowy"); // the session card follows the move

    await act(async () => { button(host, "Cofnij")!.click(); });
    await settle();
    expect((await repo.load(a.program_id))?.sessions.find((s) => s.session.id === a.id)?.session.plannedOn).toBe(addDays(today, -2));
    expect(button(host, "Przenieś na dziś")).toBeDefined(); // back to the proposal
  });

  it("'Nie teraz' hides the proposal on this device", async () => {
    await seed();
    const host = await render();
    await act(async () => { button(host, "Nie teraz")!.click(); });
    expect(host.textContent).not.toContain("Opuszczony trening siłowy");
    document.body.innerHTML = "";
    const again = await render();
    expect(again.textContent).not.toContain("Opuszczony trening siłowy");
  });

  it("no proposal when the session has a record, or when the strength module is off", async () => {
    await seed(true);
    const host = await render();
    expect(host.textContent).not.toContain("Opuszczony trening siłowy");
    document.body.innerHTML = "";
    saveModules(["running"]);
    const off = await render();
    expect(off.textContent).toBe("");
  });
});
