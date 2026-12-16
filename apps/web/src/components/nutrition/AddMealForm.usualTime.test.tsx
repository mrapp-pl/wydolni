// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import type { Food } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/ai-status", () => ({ useAiStatus: () => ({ status: { enabled: false } }) }));
vi.mock("@/components/legal/ConsentGate", () => ({ ConsentGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("./AiMealPanel", () => ({ AiMealPanel: () => null }));

import { AddMealForm } from "./AddMealForm";
import type { DayData, Repos } from "./model";

// #2206: back-filling another day pre-fills the user's usual time for the chosen meal type.
const rice = { id: "f1", name: "Ryż", brand: null, kcal_per_100g: 130, protein_g: 3, carbs_g: 28, fat_g: 0.3, serving_g: null, piece_g: null, off_code: null } as unknown as Food;
const dataFor = (day: string) => ({ day, foods: [rice], favorites: new Set<string>(), recent: [rice], recipes: [], templates: [], portions: [], lastMeals: [] }) as unknown as DayData;
// December, Warsaw = UTC+1: breakfasts at 07:30, lunches at 12:00 local.
const sample = (meal_type: string, day: string, utc: string) => ({ meal_type, at: `${day}T${utc}:00.000Z`, exact: true, day });
const samples = ["2026-12-01", "2026-12-03", "2026-12-05"].flatMap((d) => [sample("breakfast", d, "06:30"), sample("lunch", d, "11:00")]);

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function mount(day: string, addMeal = vi.fn(async () => ({ id: "m1" }))) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const repos = { nutrition: { copyLog: async () => [], mealTimeSamples: async () => samples, eatAgain: async () => [], addMeal } } as unknown as Repos;
  await act(async () => root!.render(<AddMealForm data={dataFor(day)} repos={repos} onClose={() => {}} onSaved={() => {}} />));
  return { host, addMeal };
}

const timeInput = (host: HTMLElement) => host.querySelector<HTMLInputElement>('input[type="time"]')!;
const typeSelect = (host: HTMLElement) => host.querySelector<HTMLSelectElement>("select")!;
function chooseType(host: HTMLElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(typeSelect(host), value);
    typeSelect(host).dispatchEvent(new Event("change", { bubbles: true }));
  });
}
function typeTime(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("AddMealForm usual meal time", () => {
  it("pre-fills the usual time for another day, says so, follows the type and is saved", async () => {
    const { host, addMeal } = await mount("2026-12-08");
    chooseType(host, "breakfast");
    expect(timeInput(host).value).toBe("07:30");
    expect(host.textContent).toContain(t("nutrition.add.timeUsual"));
    chooseType(host, "lunch");
    expect(timeInput(host).value).toBe("12:00");
    chooseType(host, "breakfast");
    act(() => void [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.getAttribute("aria-label")?.includes("Ryż"))!.click());
    await act(async () => void host.querySelector("form")!.requestSubmit());
    expect(addMeal).toHaveBeenCalledWith(expect.objectContaining({ day: "2026-12-08", meal_type: "breakfast", eaten_at: "2026-12-08T06:30:00.000Z" }));
  });

  it("stops following the type once the field is edited (an emptied field stays empty)", async () => {
    const { host } = await mount("2026-12-08");
    chooseType(host, "breakfast");
    typeTime(timeInput(host), "08:10");
    chooseType(host, "lunch");
    expect(timeInput(host).value).toBe("08:10");
    expect(host.textContent).not.toContain(t("nutrition.add.timeUsual"));
    typeTime(timeInput(host), "");
    chooseType(host, "breakfast");
    expect(timeInput(host).value).toBe("");
  });

  it("keeps 'now' for today and leaves the field empty for a type without a usual time", async () => {
    const today = warsawLocalDate(new Date().toISOString());
    const { host } = await mount(today);
    chooseType(host, "breakfast");
    expect(timeInput(host).value).toMatch(/^\d{2}:\d{2}$/);
    expect(host.textContent).not.toContain(t("nutrition.add.timeUsual"));
    act(() => root?.unmount());
    root = null;
    document.body.innerHTML = "";
    const past = await mount("2026-12-08");
    chooseType(past.host, "dinner");
    expect(timeInput(past.host).value).toBe("");
  });
});
