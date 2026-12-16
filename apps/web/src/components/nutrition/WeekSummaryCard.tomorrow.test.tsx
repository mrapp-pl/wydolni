// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const result = { week: "2026-12-14", value: null, observations: [], fuel: [], logged: 3, total: 7, missing: 0, waitsForToday: true, coverage7: null, runRest: null, eatingWindow: null };
const load = vi.fn(async () => result);
vi.mock("@wydolni/data/nutrition-week-load", () => ({ loadWeekSummary: () => load() }));

import { WeekSummaryCard } from "./WeekSummaryCard";
import type { DayData, Repos } from "./model";

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function mount() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(<WeekSummaryCard data={{ day: "2026-12-16" } as unknown as DayData} repos={{} as unknown as Repos} health={false} />));
  return host;
}

// #2243: "Zapisz jeszcze 0 dni" must not appear when only today's open day is missing.
describe("WeekSummaryCard while today is still open", () => {
  it("says the summary comes tomorrow instead of asking for 0 more days", async () => {
    load.mockResolvedValueOnce(result);
    const host = await mount();
    expect(host.textContent).toContain(t("nutrition.weekSummary.tomorrow", { logged: 3, total: 7 }));
    expect(host.textContent).not.toContain("Zapisz jeszcze 0");
  });

  it("keeps the 'log N more days' line when more days are needed", async () => {
    load.mockResolvedValueOnce({ ...result, logged: 2, missing: 1, waitsForToday: false });
    const host = await mount();
    expect(host.textContent).toContain("Zapisz jeszcze 1 dzień");
  });
});
