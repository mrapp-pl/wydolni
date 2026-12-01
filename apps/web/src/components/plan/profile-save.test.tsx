// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const save = vi.fn<(input: unknown) => Promise<unknown>>();
vi.mock("./data", () => ({ repos: () => ({ profile: { save } }) }));

import { BasicsForm } from "./ProfileView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function mount(onSaved: () => void) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<BasicsForm profile={null} today="2026-11-30" onSaved={onSaved} />));
  return host;
}

async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function fillAndSave(host: HTMLElement) {
  await type(host.querySelector("input[autocomplete=bday-year]")!, "1990");
  const level = host.querySelector<HTMLSelectElement>("select")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(level, "A");
    level.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await act(async () => host.querySelector<HTMLInputElement>("input[type=checkbox]")!.click());
  const saveButton = [...host.querySelectorAll("button")].find((b) => b.textContent === "Zapisz")!;
  await act(async () => saveButton.click());
}

describe("zapis profilu (#1054)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    save.mockReset();
  });

  it("błąd zapisu → komunikat w role=alert i brak „Zapisano”", async () => {
    save.mockRejectedValue(new Error("boom"));
    const onSaved = vi.fn();
    const host = await mount(onSaved);
    await fillAndSave(host);
    expect(host.querySelector("[role=alert]")?.textContent).toContain("Nie udało się zapisać");
    expect(host.textContent).not.toContain("Zapisano");
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("udany zapis → „Zapisano”, a zmiana pola je gasi", async () => {
    save.mockResolvedValue(undefined);
    const host = await mount(vi.fn());
    await fillAndSave(host);
    expect(host.querySelector("[role=status]")?.textContent).toBeTruthy();
    await type(host.querySelector("input[autocomplete=bday-year]")!, "1991");
    expect(host.querySelector("[role=status]")).toBeNull();
  });

  it("podwójne kliknięcie podczas zapisu = jeden zapis", async () => {
    let finish!: () => void;
    save.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    const host = await mount(vi.fn());
    await fillAndSave(host);
    const saveButton = [...host.querySelectorAll("button")].find((b) => b.textContent === "Zapisz")!;
    expect(saveButton.disabled).toBe(true);
    await act(async () => saveButton.click());
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });
});
