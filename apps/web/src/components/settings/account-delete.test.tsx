// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const deleteAccount = vi.fn<() => Promise<void>>();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@wydolni/data/account-remote", () => ({ deleteAccount: () => deleteAccount(), DELETE_ACCOUNT_CONFIRMATION: "USUŃ" }));
vi.mock("@/lib/account", () => ({ useAccount: () => ({ status: "signedIn", userId: "u1", email: "a@b.pl" }) }));
vi.mock("@/lib/supabase/client", () => ({ browserClient: () => ({ auth: { signOut: vi.fn() } }) }));
vi.mock("@/lib/data", () => ({ getStore: () => ({}) }));
vi.mock("@/components/auth/usePendingMigration", () => ({ usePendingMigration: () => ({ pending: null, clear: vi.fn() }) }));
vi.mock("@/components/auth/AccountGate", () => ({ markAccountDeleted: vi.fn() }));
vi.mock("@/components/pwa/ServiceWorker", () => ({ clearOfflineCache: vi.fn(async () => undefined) }));

import { AccountSection } from "./AccountSection";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("usuwanie konta w Ustawieniach (#1056)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    deleteAccount.mockReset();
  });

  async function open() {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<AccountSection />));
    const button = (label: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === label)!;
    await act(async () => button("Usuń konto").click());
    return { host, button };
  }

  it("potwierdzenie to formularz: błędne słowo nie zatwierdza, dobre wywołuje usunięcie", async () => {
    deleteAccount.mockResolvedValue(undefined);
    const { host } = await open();
    const form = host.querySelector("form")!;
    const input = form.querySelector("input")!;
    expect(document.activeElement).toBe(input);
    await type(input, "USUN");
    await act(async () => form.requestSubmit());
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(form.textContent).toContain("Wpisz dokładnie słowo USUŃ.");
    await type(input, "usuń");
    await act(async () => form.requestSubmit());
    expect(deleteAccount).toHaveBeenCalledTimes(1);
  });

  it("błąd usuwania widać w bloku potwierdzenia, obok jest „Najpierw pobierz kopię”", async () => {
    deleteAccount.mockRejectedValue(new Error("boom"));
    const { host, button } = await open();
    await type(host.querySelector("form input")!, "USUŃ");
    await act(async () => host.querySelector("form")!.requestSubmit());
    const block = host.querySelector("form")!.parentElement!;
    expect(block.querySelector("[role=status]")).not.toBeNull();
    expect(button("Najpierw pobierz kopię")).toBeDefined();
  });
});
