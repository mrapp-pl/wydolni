// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActivityRow } from "@wydolni/data/activities";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/lib/account", () => ({ useStorageNote: () => null }));
vi.mock("@/lib/data", () => ({ getStore: () => ({}) }));
vi.mock("@wydolni/data/profile", () => ({ createProfileRepo: () => ({}) }));
vi.mock("@/components/panel/PanelPage", () => ({
  PanelPage: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("./ImportCard", () => ({ ImportCard: () => null }));
vi.mock("./LoadCard", () => ({ LoadCard: () => null }));
vi.mock("./WeekEffortCard", () => ({ WeekEffortCard: () => null }));
vi.mock("./DuplicatesCard", () => ({ DuplicatesCard: () => null }));
vi.mock("./ConsistencyCard", () => ({ ConsistencyCard: () => null }));
vi.mock("./RemovedBanner", () => ({ RemovedBanner: () => null }));
vi.mock("./ManualForm", () => ({ ManualForm: () => null }));


// #2211: two runs with elevation in the newest week, none in the week before.
const run = (id: string, d: string, gain: number | null) =>
  ({ id, local_date: d, started_at: `${d}T08:00:00.000Z`, sport: "run", title: null, distance_m: 10_000, duration_s: 3000, elevation_gain_m: gain, catalog_unit_code: null }) as unknown as ActivityRow;
const rows = [run("a1", "2026-11-30", 1240), run("a2", "2026-12-02", 180), run("a3", "2026-11-25", null)];
vi.mock("./useJournal", () => ({
  useActivities: () => ({ repo: {}, rows, loadedAt: 0, error: false, reload: vi.fn() }),
}));

import { JournalScreen } from "./JournalScreen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("JournalScreen — weekly climbing (#2211)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows the week's elevation gain only for weeks that have it", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => root.render(<JournalScreen />));
    const headers = [...host.querySelectorAll("header")].map((h) => h.textContent ?? "");
    const weeks = headers.filter((h) => h.includes("km ·"));
    expect(weeks[0]).toMatch(/1\s?420\s?m przewyższenia/);
    expect(weeks[1]).not.toContain("przewyższenia");
    act(() => root.unmount());
  });
});
