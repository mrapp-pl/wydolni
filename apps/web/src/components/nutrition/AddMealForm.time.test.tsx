// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import { defaultMealTime } from "@wydolni/core/meal-time";
import type { Food } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/ai-status", () => ({ useAiStatus: () => ({ status: { enabled: false } }) }));
vi.mock("@/components/legal/ConsentGate", () => ({ ConsentGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("./AiMealPanel", () => ({ AiMealPanel: () => null }));

import { AddMealForm } from "./AddMealForm";
import type { DayData, Repos } from "./model";

// #2199: the optional "Godzina" field writes `eaten_at` (Europe/Warsaw → ISO instant).
const rice = { id: "f1", name: "Ryż", brand: null, kcal_per_100g: 130, protein_g: 3, carbs_g: 28, fat_g: 0.3, serving_g: null, piece_g: null, off_code: null } as unknown as Food;
const dataFor = (day: string) => ({ day, foods: [rice], favorites: new Set<string>(), recent: [rice], recipes: [], templates: [], portions: [], lastMeals: [] }) as unknown as DayData;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function mount(day: string, addMeal: ReturnType<typeof vi.fn>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const repos = { nutrition: { copyLog: async () => [], mealTimeSamples: async () => [], eatAgain: async () => [], addMeal } } as unknown as Repos;
  await act(async () => root!.render(<AddMealForm data={dataFor(day)} repos={repos} onClose={() => {}} onSaved={() => {}} />));
  return host;
}

const timeInput = (host: HTMLElement) => host.querySelector<HTMLInputElement>('input[type="time"]')!;

function typeTime(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function pickRiceAndSave(host: HTMLElement) {
  act(() => void [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.getAttribute("aria-label")?.includes("Ryż"))!.click());
  await act(async () => void host.querySelector("form")!.requestSubmit());
}

describe("AddMealForm meal time", () => {
  it("is labelled and empty for a past day; a typed time is stored as the Warsaw instant", async () => {
    const addMeal = vi.fn(async () => ({ id: "m1" }));
    const host = await mount("2026-12-08", addMeal);
    expect(host.textContent).toContain(t("nutrition.add.time"));
    expect(timeInput(host).value).toBe("");
    typeTime(timeInput(host), "07:30");
    await pickRiceAndSave(host);
    expect(addMeal).toHaveBeenCalledWith(expect.objectContaining({ day: "2026-12-08", eaten_at: "2026-12-08T06:30:00.000Z" }));
  });

  it("stores no time when the field stays empty", async () => {
    const addMeal = vi.fn(async () => ({ id: "m1" }));
    const host = await mount("2026-12-08", addMeal);
    await pickRiceAndSave(host);
    expect(addMeal).toHaveBeenCalledWith(expect.objectContaining({ eaten_at: null }));
  });

  it("defaults to the current time when logging for today", async () => {
    const today = warsawLocalDate(new Date().toISOString());
    const host = await mount(today, vi.fn());
    expect(timeInput(host).value).toMatch(/^\d{2}:\d{2}$/);
    expect([defaultMealTime(today, new Date(Date.now() - 60_000)), defaultMealTime(today)]).toContain(timeInput(host).value);
  });

  it("shortcuts (#2217): 'Bez godziny' clears the time; 'Teraz' only for today and refills it", async () => {
    const button = (host: HTMLElement, label: string) => [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === label);
    const addMeal = vi.fn(async () => ({ id: "m1" }));
    const past = await mount("2026-12-08", addMeal);
    expect(button(past, t("nutrition.add.timeNow"))).toBeUndefined();
    typeTime(timeInput(past), "07:30");
    act(() => button(past, t("nutrition.add.timeNone"))!.click());
    expect(timeInput(past).value).toBe("");
    await pickRiceAndSave(past);
    expect(addMeal).toHaveBeenCalledWith(expect.objectContaining({ eaten_at: null }));
    act(() => root?.unmount());
    root = null;
    document.body.innerHTML = "";

    const today = warsawLocalDate(new Date().toISOString());
    const host = await mount(today, vi.fn());
    act(() => button(host, t("nutrition.add.timeNone"))!.click());
    expect(timeInput(host).value).toBe("");
    act(() => button(host, t("nutrition.add.timeNow"))!.click());
    expect(timeInput(host).value).toMatch(/^\d{2}:\d{2}$/);
  });
});

