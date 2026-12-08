// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { CopyPanel } from "./MealsCard";
import type { Repos } from "./model";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ENTRY = { id: "e1", day: "2026-12-07", mealType: "breakfast", name: "Owsianka", kcal: 300 };

async function setup(nutrition: Record<string, unknown>) {
  const host = document.createElement("div");
  document.body.append(host);
  const onDone = vi.fn();
  const repos = { nutrition } as unknown as Repos;
  await act(async () => createRoot(host).render(<CopyPanel day="2026-12-08" repos={repos} onDone={onDone} />));
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  return { host, onDone };
}

describe("CopyPanel failure states", () => {
  it("shows an error with retry, not the empty message, when the day list fails to load", async () => {
    const copyLog = vi.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValue([ENTRY]);
    const { host } = await setup({ copyLog });
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Nie udało się wczytać");
    expect(host.textContent).not.toContain("nie ma czego kopiować");
    const retry = [...host.querySelectorAll("button")].find((b) => b.textContent === "Spróbuj ponownie")!;
    await act(async () => {
      retry.click();
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(copyLog).toHaveBeenCalledTimes(2);
    expect(host.querySelector('[role="alert"]')).toBeNull();
    expect(host.querySelector("form")).not.toBeNull();
  });

  it("shows a loading line while the days load", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const repos = { nutrition: { copyLog: () => new Promise(() => {}) } } as unknown as Repos;
    await act(async () => createRoot(host).render(<CopyPanel day="2026-12-08" repos={repos} onDone={vi.fn()} />));
    expect(host.querySelector('[role="status"]')?.textContent).toContain("Wczytuję");
  });

  it("keeps the form and shows a message when the copy itself fails", async () => {
    const copyMealsTracked = vi.fn().mockRejectedValue(new Error("boom"));
    const { host, onDone } = await setup({ copyLog: async () => [ENTRY], copyMealsTracked });
    await act(async () => {
      host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(copyMealsTracked).toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Nie udało się skopiować");
    expect(host.querySelector("form")).not.toBeNull();
  });
});
