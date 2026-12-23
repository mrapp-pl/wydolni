// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import type { GoalsData } from "./model";

const repo = vi.hoisted(() => ({ saveSimple: vi.fn(), add: vi.fn() }));
vi.mock("./model", () => ({ goalRepos: () => ({ goals: { saveSimple: repo.saveSimple }, habits: { add: repo.add } }) }));

import { HabitsManager } from "./Habits";
import { SimpleGoals } from "./SimpleGoals";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const goals = { data: { days: [] }, active: [], habits: [], weekKm: 0, races: [] } as unknown as GoalsData;
const today = "2026-12-06";

afterEach(() => {
  document.body.innerHTML = "";
});

async function submitTwice(node: React.ReactElement, open: string) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(node));
  await act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent === open)!.click());
  const field = host.querySelector<HTMLInputElement>("form input")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "9000");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const form = host.querySelector("form")!;
  await act(async () => form.requestSubmit());
  await act(async () => form.requestSubmit());
}

describe("a double submit writes once", () => {
  it("simple goal", async () => {
    repo.saveSimple.mockReturnValue(new Promise(() => {}));
    await submitTwice(<SimpleGoals goals={goals} today={today} onChanged={vi.fn()} health />, t("goals.simple.add"));
    expect(repo.saveSimple).toHaveBeenCalledTimes(1);
  });

  it("habit", async () => {
    repo.add.mockReturnValue(new Promise(() => {}));
    await submitTwice(<HabitsManager habits={[]} today={today} onChanged={vi.fn()} />, t("goals.habits.add"));
    expect(repo.add).toHaveBeenCalledTimes(1);
  });
});
