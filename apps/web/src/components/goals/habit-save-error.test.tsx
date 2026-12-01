// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HabitStatus } from "@wydolni/data/habits";

const setChecked = vi.fn(async () => {
  throw new Error("boom");
});
vi.mock("./model", () => ({ goalRepos: () => ({ habits: { setChecked, add: vi.fn(), remove: vi.fn() } }) }));

import { HabitsToday } from "./Habits";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const status = {
  habit: { id: "h1", name: "Rozciąganie" },
  streak: { current: 0, best: 0, last7: 0 },
  done: false,
  checked: false,
} as unknown as HabitStatus;

describe("odhaczenie nawyku — błąd zapisu (#1238)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("pokazuje komunikat i nie odświeża listy", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const onChanged = vi.fn();
    await act(async () => createRoot(host).render(<HabitsToday habits={[status]} today="2026-11-30" onChanged={onChanged} />));
    await act(async () => host.querySelector<HTMLButtonElement>('button[role="checkbox"]')!.click());
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Nie udało się zapisać nawyku");
    expect(onChanged).not.toHaveBeenCalled();
  });
});
