// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { todayLocal } from "@wydolni/core/calendar";
import { StrengthTonnageStrip } from "./StrengthTonnageStrip";
import { strengthRepo } from "./data";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

async function render(): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<StrengthTonnageStrip version={null} />));
  await settle();
  return host;
}

describe("StrengthTonnageStrip (#2225)", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => { document.body.innerHTML = ""; });

  it("is hidden when no week has training", async () => {
    expect((await render()).textContent).toBe("");
  });

  it("shows 6 weeks in tonnes, the newest in progress", async () => {
    const repo = strengthRepo();
    const program = await repo.createProgram({ title: "Siła", weeks: 1 });
    const s = await repo.addSession(program.id, 1, "A");
    await repo.updateSession(s.id, { planned_on: todayLocal() });
    const rx = await repo.addPrescription(s.id, { exercise: "przysiad", reps_text: "10", sets: 2, load_text: "100kg" });
    await repo.logSet(rx.id, { set_no: 1, reps_done: 10, load_kg: 100, done: true });
    await repo.logSet(rx.id, { set_no: 2, reps_done: 10, load_kg: 100, done: true });
    const host = await render();
    const items = host.querySelectorAll("ol > li");
    expect(items).toHaveLength(6);
    expect(items[5]?.getAttribute("aria-label")).toContain("(w toku)");
    expect(items[5]?.textContent).toContain("2,0 t");
    expect(items[0]?.getAttribute("aria-label")).toContain("bez treningu");
  });
});
