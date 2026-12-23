// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startOfWeek, todayLocal } from "@wydolni/core/calendar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const page = vi.hoisted(() => ({ day: "", executed: vi.fn<(from: string, to: string) => Promise<never[]>>(async () => []) }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams({ dzien: page.day }), useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
// Only the read of the week matters here; it never finishes, so the screen stays on its loading state.
vi.mock("./data", async (original) => ({
  ...(await original<typeof import("./data")>()),
  loadAthlete: () => new Promise(() => undefined),
  repos: () => ({ races: { list: async () => [] }, plan: { listRange: async () => [], all: async () => [], executed: page.executed } }),
}));

import { PlanView } from "./PlanView";

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
  page.executed.mockClear();
});

async function weekReadFor(day: string) {
  page.day = day;
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(<PlanView />));
  return page.executed.mock.calls[0]?.[0];
}

describe("PlanView opened from a link with a day", () => {
  it("reads the week of that day", async () => {
    expect(await weekReadFor("2026-12-02")).toBe("2026-11-30");
  });

  it.each(["0000-01-01", "0000-03-15", "2026-02-30", "9999-12-31"])("ignores the impossible day %s and reads the current week", async (day) => {
    expect(await weekReadFor(day)).toBe(startOfWeek(todayLocal()));
  });
});
