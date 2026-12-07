// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import type { GoalsData } from "./model";

const saveSimple = vi.fn(async () => {
  throw new TypeError("Failed to fetch");
});
vi.mock("./model", () => ({ goalRepos: () => ({ goals: { saveSimple, setStatus: vi.fn() } }) }));

import { SimpleGoals } from "./SimpleGoals";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const goals = { data: { days: [] }, active: [], habits: [], weekKm: 0, races: [] } as unknown as GoalsData;

describe("simple goal save error (#1386)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows a Polish message, never the raw error", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const onChanged = vi.fn();
    await act(async () => createRoot(host).render(<SimpleGoals goals={goals} today="2026-12-06" onChanged={onChanged} health />));
    const add = [...host.querySelectorAll<HTMLButtonElement>("li button")].find((b) => b.textContent === t("goals.simple.add"))!;
    await act(async () => add.click());
    const input = host.querySelector<HTMLInputElement>("input")!;
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      set.call(input, "10000");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => host.querySelector<HTMLFormElement>("form")!.requestSubmit());
    expect(saveSimple).toHaveBeenCalled();
    const text = host.querySelector('[role="alert"]')?.textContent ?? "";
    expect(text).toContain("Nie udało się zapisać celu");
    expect(text).not.toContain("Failed to fetch");
    expect(onChanged).not.toHaveBeenCalled();
  });
});
