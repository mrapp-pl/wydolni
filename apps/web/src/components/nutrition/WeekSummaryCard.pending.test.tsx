// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { weekDates } from "@wydolni/core/calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import type { DayData, Repos } from "./model";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = "2026-12-16";
let result: Record<string, unknown> = {};
vi.mock("@wydolni/data/nutrition-week-load", () => ({ loadWeekSummary: async () => result }));

import { WeekSummaryCard } from "./WeekSummaryCard";

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function mount(logged: number, missing: number) {
  result = { week: weekDates(DAY)[0], value: null, observations: [], fuel: [], logged, total: 7, missing, coverage7: null, runRest: null };
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(<WeekSummaryCard data={{ day: DAY } as unknown as DayData} repos={{ nutrition: {}, store: {} } as unknown as Repos} health={false} />));
  return host.textContent ?? "";
}

// #2215: today completes the count but is still open, so the summary is not there yet — never "Zapisz jeszcze 0 dni".
describe("WeekSummaryCard before the summary", () => {
  it("says the summary comes tomorrow when nothing more is missing", async () => {
    const text = await mount(3, 0);
    expect(text).toContain(t("nutrition.weekSummary.notEnoughToday", { logged: 3, total: 7 }));
    expect(text).not.toContain("0 dni");
  });

  it("still asks for the missing days otherwise", async () => {
    const text = await mount(1, 2);
    expect(text).toContain("Zapisz jeszcze 2 dni");
  });
});
