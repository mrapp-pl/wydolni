// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ACCESSORY_LABEL } from "@wydolni/core/strength-accessory";
import { t } from "@wydolni/ui-tokens/i18n";
import { saveModules } from "@/lib/modules";
import { AthleteSession } from "./AthleteSession";
import { strengthRepo } from "./data";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("@/lib/account", () => ({ useAccount: () => ({ status: "disabled" }) }));

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });

beforeEach(async () => {
  window.localStorage.clear();
  saveModules(["running", "strength"]);
  const repo = strengthRepo();
  const program = await repo.createProgram({ title: "Siła zimą", weeks: 1 });
  const session = await repo.addSession(program.id, 1, "A");
  await repo.addPrescription(session.id, { exercise: "clamshells", reps_text: "12", sets: 3 });
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

it("a set that could not be saved says so and stays open", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<AthleteSession />));
  await settle();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("quota");
  });
  const tick = () => [...host.querySelectorAll("button")].filter((b) => b.textContent?.includes(t("strength.athlete.asPlanned")));
  const before = tick().length;
  await act(async () => tick()[0]!.click());
  await settle();
  expect(host.querySelector('[role="alert"]')?.textContent).toBe(t("common.saveError"));
  expect(tick()).toHaveLength(before);
});

it("an accessory row that could not be saved says so and stays unticked", async () => {
  const repo = strengthRepo();
  const [program] = await repo.listPrograms();
  const block = await repo.addSession(program!.id, 1, ACCESSORY_LABEL);
  await repo.addPrescription(block.id, { exercise: "deska", reps_text: "30 s", sets: 2 });
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<AthleteSession />));
  await settle();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("quota");
  });
  const box = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  await act(async () => box.click());
  await settle();
  expect(host.querySelector('[role="alert"]')?.textContent).toBe(t("common.saveError"));
  expect(box.checked).toBe(false);
});
