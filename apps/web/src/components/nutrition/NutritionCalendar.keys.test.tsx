// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nutritionCalendarMonth } from "@wydolni/core/nutrition-calendar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TODAY = "2026-12-08";
const FACTS = new Map([["2026-12-09", { eatenKcal: 0, mealCount: 0, targetKcal: null, trained: false, trainingPlanned: true, plannedTitle: "Bieg progowy", plannedDistanceM: 10_000 }]]);

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("./ui", () => ({ useToday: () => TODAY }));
vi.mock("./model", () => ({ useRepos: () => ({}) }));
vi.mock("@/components/legal/useConsents", () => ({ ConsentsProvider: ({ children }: { children: React.ReactNode }) => children, useConsents: () => ({ states: { health_data: { granted: false } } }) }));
vi.mock("@/components/legal/ConsentGate", () => ({ ConsentGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/panel/PanelPage", () => ({ PanelPage: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("./CatchUpStrip", () => ({ CatchUpStrip: () => null }));
vi.mock("./WeekRampTag", () => ({ WeekRampTag: () => null }));
vi.mock("./CalendarDay", () => ({ CalendarDay: ({ cell }: { cell: { date: string } }) => <p id="day">{cell.date}</p> }));
vi.mock("next/link", () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock("./calendar-model", () => ({
  useMonthData: (_r: unknown, month: string | null) => ({ data: month ? nutritionCalendarMonth(month, FACTS, TODAY) : null, error: null, retry: () => {} }),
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
  root = null;
  document.body.innerHTML = "";
});

function mount() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(<NutritionCalendar />));
  // switch to the month grid
  const month = [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((i) => i.value === "month");
  act(() => month!.click());
  return host;
}

const cell = (host: HTMLElement, date: string) => host.querySelector<HTMLElement>(`[data-date="${date}"]`)!;
const press = (el: HTMLElement, key: string) => act(() => void el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));

describe("NutritionCalendar month grid keyboard", () => {
  it("has exactly one tab stop and every cell has a spoken name", () => {
    const host = mount();
    const cells = [...host.querySelectorAll<HTMLElement>("[role=gridcell]")];
    expect(cells.filter((c) => c.tabIndex === 0)).toHaveLength(1);
    expect(cell(host, TODAY).tabIndex).toBe(0);
    for (const c of cells) expect(c.getAttribute("aria-label")).toBeTruthy();
  });

  it("moves with arrows, Home/End and keeps the single tab stop on the focused cell", () => {
    const host = mount();
    cell(host, TODAY).focus();
    press(cell(host, TODAY), "ArrowRight");
    expect(document.activeElement).toBe(cell(host, "2026-12-09"));
    expect(cell(host, "2026-12-09").tabIndex).toBe(0);
    expect(cell(host, TODAY).tabIndex).toBe(-1);
    press(cell(host, "2026-12-09"), "ArrowDown");
    expect(document.activeElement).toBe(cell(host, "2026-12-16"));
    press(cell(host, "2026-12-16"), "Home");
    expect(document.activeElement).toBe(cell(host, "2026-12-14"));
    press(cell(host, "2026-12-14"), "End");
    expect(document.activeElement).toBe(cell(host, "2026-12-20"));
  });

  it("PageDown moves to the next month and focuses the same day there", () => {
    const host = mount();
    cell(host, TODAY).focus();
    press(cell(host, TODAY), "PageDown");
    expect(document.activeElement).toBe(cell(host, "2027-01-08"));
  });
});

describe("NutritionCalendar day sheet", () => {
  const frame = () => act(() => new Promise<void>((done) => requestAnimationFrame(() => done())));

  it("opens from a month cell and gives the focus back to it", async () => {
    const host = mount();
    act(() => cell(host, "2026-12-10").click());
    expect(host.querySelector("#day")?.textContent).toBe("2026-12-10");
    act(() => host.querySelector<HTMLButtonElement>('button[aria-label="Zamknij"]')!.click());
    await frame();
    expect(document.activeElement).toBe(cell(host, "2026-12-10"));
  });

  it("does the same from a week row, which has the full spoken label", async () => {
    const host = mount();
    act(() => [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((i) => i.value === "week")!.click());
    const row = cell(host, "2026-12-09");
    expect(row.getAttribute("aria-label")).toContain("Brak zapisanych posiłków");
    expect(row.getAttribute("aria-label")).toContain("Bieg progowy · 10 km");
    expect(row.textContent).toContain("Bieg progowy · 10 km");
    act(() => row.click());
    act(() => void host.querySelector("dialog")!.dispatchEvent(new Event("cancel", { cancelable: true })));
    await frame();
    expect(document.activeElement).toBe(cell(host, "2026-12-09"));
  });
});
