// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/lib/account", () => ({ useStorageNote: () => null }));
vi.mock("@/lib/data", () => ({ getStore: () => ({}) }));
vi.mock("@wydolni/data/profile", () => ({ createProfileRepo: () => ({}) }));
vi.mock("@/components/panel/PanelPage", () => ({
  PanelPage: ({ children, action }: { children: React.ReactNode; action: React.ReactNode }) => (
    <main>
      {action}
      {children}
    </main>
  ),
}));
vi.mock("./ImportCard", () => ({ ImportCard: () => null }));
vi.mock("./LoadCard", () => ({ LoadCard: () => null }));
vi.mock("./WeekEffortCard", () => ({ WeekEffortCard: () => null }));
vi.mock("./DuplicatesCard", () => ({ DuplicatesCard: () => null }));
vi.mock("./ConsistencyCard", () => ({ ConsistencyCard: () => null }));
vi.mock("./RemovedBanner", () => ({ RemovedBanner: () => null }));
vi.mock("./ManualForm", () => ({
  ManualForm: ({ day, onCancel }: { day?: string | null; onCancel: () => void }) => (
    <button id="form" type="button" onClick={onCancel}>
      {day ?? "today"}
    </button>
  ),
}));

vi.mock("./useJournal", () => {
  const rows = [{ id: "a", local_date: "2026-11-30", started_at: "2026-11-30T08:00:00.000Z", sport: "run", title: null, distance_m: 5000, duration_s: 1800, catalog_unit_code: null }];
  return { useActivities: () => ({ repo: {}, rows, loadedAt: 0, error: false, reload: vi.fn() }) };
});

import { JournalScreen } from "./JournalScreen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("JournalScreen — form opened from a calendar day", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    window.history.replaceState(null, "", "/");
  });

  it("starts with the linked day, but the journal's own button starts with today", async () => {
    // Like a link inside the app: the address changes without a `hashchange` event.
    window.history.replaceState(null, "", "/app/dziennik#dodaj=2026-12-01");
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<JournalScreen />));
    const form = () => host.querySelector<HTMLButtonElement>("#form");
    expect(form()?.textContent).toBe("2026-12-01");
    await act(async () => form()!.click());
    expect(form()).toBeNull();
    await act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent ?.includes("Dodaj ręcznie"))!.click());
    expect(form()?.textContent).toBe("today");
  });
});
