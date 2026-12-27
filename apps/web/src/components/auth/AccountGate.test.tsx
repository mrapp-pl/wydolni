// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  pathname: "/app",
  account: { status: "signedIn", userId: "u1" } as { status: string; userId?: string },
  profile: null as unknown,
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: state.replace, push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => state.pathname,
}));
vi.mock("@/lib/account", () => ({ useAccount: () => state.account }));
vi.mock("@/lib/data", () => ({ getStore: () => ({}) }));
vi.mock("@/lib/supabase/client", () => ({ browserClient: () => ({}) }));
vi.mock("@/lib/supabase/config", () => ({ panelRequiresLogin: () => true }));
vi.mock("@wydolni/data/profile", () => ({ createProfileRepo: () => ({ get: async () => state.profile }) }));
vi.mock("@wydolni/data/account-remote", () => ({
  onboardingComplete: (profile: unknown) => profile !== null,
  pendingAcceptances: async () => [],
}));
vi.mock("./usePendingMigration", () => ({ usePendingMigration: () => ({ pending: null, clear: vi.fn() }) }));

import { AccountGate } from "./AccountGate";

const INVITE = `/app/zaproszenie/${"a".repeat(64)}`;
let root: Root | null = null;

async function render() {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(<AccountGate />));
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
}

beforeEach(() => {
  state.replace.mockReset();
  state.profile = null;
  state.account = { status: "signedIn", userId: "u1" };
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("AccountGate na stronie zaproszenia trenera", () => {
  it("zalogowany bez onboardingu/Dokumentów: /witaj z powrotem na zaproszenie (najpierw Regulamin, potem zgoda dla trenera)", async () => {
    state.pathname = INVITE;
    await render();
    expect(state.replace).toHaveBeenCalledWith(`/witaj?dalej=${encodeURIComponent(INVITE)}`);
  });

  it("bez sesji: zostaje na stronie (podgląd i prośba o link), bez przekierowania na logowanie", async () => {
    state.pathname = INVITE;
    state.account = { status: "signedOut" };
    await render();
    expect(state.replace).not.toHaveBeenCalled();
  });

  it("na innych ekranach bez zmian: /witaj bez powrotu, a bez sesji logowanie", async () => {
    state.pathname = "/app/kalendarz";
    await render();
    expect(state.replace).toHaveBeenCalledWith("/witaj");
    act(() => root?.unmount());
    state.replace.mockReset();
    state.account = { status: "signedOut" };
    await render();
    expect(state.replace).toHaveBeenCalledWith(`/logowanie?dalej=${encodeURIComponent("/app/kalendarz")}`);
  });

  it("ukończony onboarding: brak przekierowania", async () => {
    state.pathname = INVITE;
    state.profile = { birth_year: 1990 };
    await render();
    expect(state.replace).not.toHaveBeenCalled();
  });
});
