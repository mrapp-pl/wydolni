// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nutritionCalendarMonth } from "@wydolni/core/nutrition-calendar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TODAY = "2026-12-08";
const page = vi.hoisted(() => ({ day: "", food: false, months: [] as (string | null)[] }));

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams({ dzien: page.day }) }));
vi.mock("./ui", () => ({ useToday: () => TODAY }));
vi.mock("./model", () => ({ useRepos: () => ({}) }));
// Only the state of the consents is made up; the gate itself is the real one.
vi.mock("@/components/legal/useConsents", () => ({
  ConsentsProvider: ({ children }: { children: React.ReactNode }) => children,
  consentText: () => "",
  useConsents: () => ({ states: { nutrition_data: { granted: page.food, at: null }, health_data: { granted: true, at: null } }, onAccount: false, grant: vi.fn() }),
}));
vi.mock("@/components/panel/PanelPage", () => ({ PanelPage: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("./CatchUpStrip", () => ({ CatchUpStrip: () => null }));
vi.mock("./WeekRampTag", () => ({ WeekRampTag: () => null }));
vi.mock("./CalendarDay", () => ({ CalendarDay: ({ cell }: { cell: { date: string } }) => <p id="day">{cell.date}</p> }));
vi.mock("next/link", () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock("./calendar-model", () => ({
  useMonthData: (_r: unknown, month: string | null) => {
    page.months.push(month);
    return { data: month ? nutritionCalendarMonth(month, new Map(), TODAY) : null, error: null, retry: () => {}, reload: () => {} };
  },
}));

import { NutritionCalendar } from "./NutritionCalendar";

HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute("open");
};

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
});

function open(day: string, food: boolean) {
  Object.assign(page, { day, food, months: [] });
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(<NutritionCalendar />));
  return host;
}

describe("NutritionCalendar opened from a link with a day", () => {
  it("opens the sheet of that day", () => {
    expect(open("2026-12-02", true).querySelector("dialog[open] #day")?.textContent).toBe("2026-12-02");
  });

  it("without the food consent shows only the gate, also when the health consent is given", () => {
    const host = open("2026-12-02", false);
    expect(host.querySelector("dialog")).toBeNull();
    expect(host.querySelector("#day")).toBeNull();
    expect(host.querySelectorAll('input[type="checkbox"]')).toHaveLength(1);
    expect(host.textContent).toContain("Dziennik żywienia to Dane o zdrowiu");
  });

  it.each(["0000-01-01", "2026-02-30", "9999-12-31"])("ignores the impossible day %s and stays on the current month", (day) => {
    const host = open(day, true);
    expect(host.querySelector("dialog[open]")).toBeNull();
    expect(new Set(page.months)).toEqual(new Set(["2026-12-01"]));
  });
});
