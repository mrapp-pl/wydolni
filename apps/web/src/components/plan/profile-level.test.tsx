// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProfileRow } from "@wydolni/data/profile";

const save = vi.fn<(input: unknown) => Promise<unknown>>(async () => undefined);
vi.mock("./data", () => ({ repos: () => ({ profile: { save } }) }));

import { BasicsForm } from "./ProfileView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function mount(profile: ProfileRow | null) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<BasicsForm profile={profile} today="2026-11-30" onSaved={vi.fn()} />));
  return host;
}

async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("poziom w profilu (#1053)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    save.mockClear();
  });

  it("nowy profil: poziom pusty, zapis bez wyboru → błąd przy polu i brak zapisu", async () => {
    const host = await mount(null);
    const select = host.querySelector("select")!;
    expect(select.value).toBe("");
    await type(host.querySelector("input[autocomplete=bday-year]")!, "1990");
    await act(async () => host.querySelector<HTMLInputElement>("input[type=checkbox]")!.click());
    await act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent === "Zapisz")!.click());
    expect(save).not.toHaveBeenCalled();
    expect(select.getAttribute("aria-invalid")).toBe("true");
    expect(host.textContent).toContain("Wybierz poziom — od niego");
  });

  it("zapisany profil otwiera się z zapisanym poziomem", async () => {
    const host = await mount({ birth_year: 1990, level: "C", height_cm: null, age_confirmed_at: "2026-01-01" } as unknown as ProfileRow);
    expect(host.querySelector("select")!.value).toBe("C");
  });
});
