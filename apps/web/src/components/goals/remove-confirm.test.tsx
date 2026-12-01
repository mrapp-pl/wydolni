// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HabitStatus } from "@wydolni/data/habits";

const remove = vi.fn(async () => undefined);
vi.mock("./model", () => ({ goalRepos: () => ({ habits: { remove, setChecked: vi.fn() }, goals: { setStatus: vi.fn() } }) }));

import { HabitsManager } from "./Habits";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const status = {
  habit: { id: "h1", name: "Rozciąganie" },
  streak: { current: 3, best: 5, last7: 4 },
  done: false,
  checked: false,
} as unknown as HabitStatus;

describe("usuwanie nawyku (#797)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    remove.mockClear();
  });

  it("pierwsze kliknięcie niczego nie kasuje, dopiero potwierdzenie", async () => {
    // jsdom nie ma showModal
    HTMLDialogElement.prototype.showModal ||= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close ||= function (this: HTMLDialogElement) { this.removeAttribute("open"); };
    const host = document.createElement("div");
    document.body.append(host);
    const onChanged = vi.fn();
    await act(async () => createRoot(host).render(<HabitsManager habits={[status]} today="2026-11-30" onChanged={onChanged} />));
    const buttons = () => [...host.querySelectorAll("button")];
    const click = async (label: string, last = false) => {
      const found = buttons().filter((b) => b.textContent === label);
      await act(async () => (last ? found[found.length - 1] : found[0])!.click());
    };
    await click("Usuń");
    expect(remove).not.toHaveBeenCalled();
    expect(host.querySelector("dialog")?.textContent).toContain("Rozciąganie");
    await click("Anuluj");
    expect(remove).not.toHaveBeenCalled();
    await click("Usuń");
    await click("Usuń", true);
    expect(remove).toHaveBeenCalledWith("h1");
    expect(onChanged).toHaveBeenCalled();
  });
});
