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

// 30 weekly runs, one per week, the newest on 2026-11-30 (a Monday).
const rows = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 10, 30) - i * 7 * 86_400_000).toISOString().slice(0, 10);
  return {
    id: `a${i}`,
    local_date: d,
    started_at: `${d}T08:00:00.000Z`,
    sport: "run",
    title: null,
    distance_m: 5000,
    duration_s: 1800,
    catalog_unit_code: null,
  } as unknown as ActivityRow;
});
vi.mock("./useJournal", () => ({
  useActivities: () => ({ repo: {}, rows, loadedAt: 0, error: false, reload: vi.fn() }),
}));

import { JournalScreen } from "./JournalScreen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("JournalScreen — week paging", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders 12 weeks first, reveals 12 more, focuses the first new week and ends after 30", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<JournalScreen />));

    const weekHeadings = () => host.querySelectorAll("h2[id^='week-']");
    const more = () => [...host.querySelectorAll("button")].find((b) => b.textContent === "Pokaż wcześniejsze tygodnie");
    expect(weekHeadings()).toHaveLength(12);
    expect(more()).toBeTruthy();

    await act(async () => more()!.click());
    expect(weekHeadings()).toHaveLength(24);
    expect(document.activeElement).toBe(weekHeadings()[12]);
    expect(host.textContent).toContain("Pokazano jeszcze 12 wcześniejszych tygodni.");

    await act(async () => more()!.click());
    expect(weekHeadings()).toHaveLength(30);
    expect(document.activeElement).toBe(weekHeadings()[24]);
    expect(more()).toBeUndefined();
  });
});
