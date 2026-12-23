// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nutritionCalendarMonth, type NutritionDayFacts } from "@wydolni/core/nutrition-calendar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TODAY = "2027-01-04"; // Monday
let facts = new Map<string, NutritionDayFacts>();

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("./ui", () => ({ useToday: () => TODAY }));
vi.mock("./model", () => ({ useRepos: () => ({}) }));
vi.mock("@/components/legal/useConsents", () => ({ ConsentsProvider: ({ children }: { children: React.ReactNode }) => children, useConsents: () => ({ states: { health_data: { granted: false } } }) }));
vi.mock("@/components/legal/ConsentGate", () => ({ ConsentGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/panel/PanelPage", () => ({ PanelPage: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("./CatchUpStrip", () => ({ CatchUpStrip: () => null }));
vi.mock("./WeekRampTag", () => ({ WeekRampTag: () => null }));
vi.mock("next/link", () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock("./calendar-model", () => ({
  useMonthData: (_r: unknown, month: string | null) => ({ data: month ? nutritionCalendarMonth(month, facts, TODAY) : null, error: null, retry: () => {} }),
}));

import { NutritionCalendar } from "./NutritionCalendar";

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

function text() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(<NutritionCalendar />));
  return host.textContent!;
}

const day = (eatenKcal: number): NutritionDayFacts => ({ mealCount: 3, eatenKcal, targetKcal: 2000 });

describe("NutritionCalendar summary line", () => {
  it("does not claim an average of 0 kcal when only today is logged", () => {
    facts = new Map([[TODAY, day(1121)]]);
    const shown = text();
    expect(shown).toContain("W tym tygodniu zapisany jest tylko dzisiejszy dzień.");
    expect(shown).not.toContain("średnio 0 kcal");
  });

  it("averages the closed days once there are any", () => {
    facts = new Map([["2027-01-01", day(2000)], [TODAY, day(1121)]]);
    const host = text();
    expect(host).toContain("W tym tygodniu zapisany jest tylko dzisiejszy dzień."); // the week starts today, earlier weeks have entries
    const month = [...document.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((i) => i.value === "month")!;
    act(() => month.click());
    expect(document.body.textContent).toContain("Zapisane dni: 2, w celu: 1, średnio 2000 kcal na zapisany dzień.");
  });
});
