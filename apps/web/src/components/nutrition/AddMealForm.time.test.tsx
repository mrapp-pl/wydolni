// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Food } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/ai-status", () => ({ useAiStatus: () => ({ status: { enabled: false } }) }));
vi.mock("@/components/legal/ConsentGate", () => ({ ConsentGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("./AiMealPanel", () => ({ AiMealPanel: () => null }));

import { AddMealForm } from "./AddMealForm";
import type { DayData, Repos } from "./model";

const TODAY = "2026-12-16";
const rice = { id: "f1", name: "Ryż", brand: null, kcal_per_100g: 130, protein_g: 3, carbs_g: 28, fat_g: 0.3, serving_g: null, piece_g: null, off_code: null } as unknown as Food;
const template = { id: "t1", name: "Szybkie śniadanie", meal_type: "breakfast", items: [{ name: "Owsianka", kcal: 400 }] };
const dataFor = (day: string) => ({ day, foods: [rice], favorites: new Set<string>(), recent: [rice], recipes: [], templates: [template], portions: [] }) as unknown as DayData;
// Own history: breakfasts at 7:30, lunches at 12:00; no dinners.
const samples = ["01", "02", "03"].flatMap((d) => [
  { meal_type: "breakfast", at: `2026-12-${d}T06:30:00Z`, minutes: 450 },
  { meal_type: "lunch", at: `2026-12-${d}T11:00:00Z`, minutes: 720 },
]);

let root: ReturnType<typeof createRoot> | null = null;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-16T07:10:00Z")); // 08:10 in Warsaw
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.useRealTimers();
});

async function mount(day: string) {
  const addMeal = vi.fn(async () => ({ id: "m1" }));
  const applyTemplate = vi.fn(async () => 1);
  const repos = {
    nutrition: { copyLog: async () => [], mealTimeSamples: async () => samples, eatAgain: async () => [], foodUsage: async () => new Map(), addMeal, applyTemplate },
  } as unknown as Repos;
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(<AddMealForm data={dataFor(day)} repos={repos} onClose={() => {}} onSaved={() => {}} />));
  return { host, addMeal, applyTemplate };
}

const time = (host: HTMLElement) => host.querySelector<HTMLInputElement>('input[type="time"]')!;
const button = (host: HTMLElement, label: string) => [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === label);
const click = (host: HTMLElement, label: string) => act(() => button(host, label)!.click());
function set(element: HTMLInputElement | HTMLSelectElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")!.set!.call(element, value);
    element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
}
const setType = (host: HTMLElement, type: string) => set(host.querySelector("select")!, type);
async function saveRice(host: HTMLElement) {
  act(() => void [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.getAttribute("aria-label")?.includes("Ryż"))!.click());
  await act(async () => void host.querySelector("form")!.requestSubmit());
}

describe("AddMealForm: 'Teraz' and 'Bez godziny' (#2217)", () => {
  it("today: 'Bez godziny' saves no time, 'Teraz' brings the current time back", async () => {
    const { host, addMeal } = await mount(TODAY);
    expect(time(host).value).toBe("08:10");
    click(host, t("nutrition.add.mealTimeNone"));
    expect(time(host).value).toBe("");
    await saveRice(host);
    expect(addMeal).toHaveBeenLastCalledWith(expect.objectContaining({ day: TODAY, eaten_at: null }));
    click(host, t("nutrition.add.mealTimeNow"));
    expect(time(host).value).toBe("08:10");
    await saveRice(host);
    expect(addMeal).toHaveBeenLastCalledWith(expect.objectContaining({ day: TODAY, eaten_at: "2026-12-16T07:10:00.000Z" }));
  });

  it("a form left open since the morning saves the real time of the save, a typed time stays", async () => {
    const { host, addMeal } = await mount(TODAY);
    vi.setSystemTime(new Date("2026-12-16T12:45:00Z"));
    await saveRice(host);
    expect(addMeal).toHaveBeenLastCalledWith(expect.objectContaining({ eaten_at: "2026-12-16T12:45:00.000Z" }));
    set(time(host), "12:00");
    await saveRice(host);
    expect(addMeal).toHaveBeenLastCalledWith(expect.objectContaining({ eaten_at: "2026-12-16T11:00:00.000Z" }));
  });

  it("another day has no 'Teraz'", async () => {
    const { host } = await mount("2026-12-15");
    expect(button(host, t("nutrition.add.mealTimeNow"))).toBeUndefined();
    expect(button(host, t("nutrition.add.mealTimeNone"))).toBeDefined();
  });
});

describe("AddMealForm: usual time when back-filling (#2206)", () => {
  it("follows the meal type with a hint and is saved on the back-filled day", async () => {
    const { host, addMeal } = await mount("2026-12-15");
    setType(host, "lunch");
    expect(time(host).value).toBe("12:00");
    setType(host, "breakfast");
    expect(time(host).value).toBe("07:30");
    expect(host.textContent).toContain(t("nutrition.add.mealTimeUsual"));
    await saveRice(host);
    expect(addMeal).toHaveBeenCalledWith(expect.objectContaining({ day: "2026-12-15", meal_type: "breakfast", eaten_at: "2026-12-15T06:30:00.000Z" }));
    setType(host, "dinner"); // no history for dinner
    expect(time(host).value).toBe("");
  });

  it("stops following once the user sets the field, also to 'Bez godziny'", async () => {
    const { host } = await mount("2026-12-15");
    set(time(host), "09:20");
    setType(host, "lunch");
    expect(time(host).value).toBe("09:20");
    expect(host.textContent).not.toContain(t("nutrition.add.mealTimeUsual"));
    click(host, t("nutrition.add.mealTimeNone"));
    setType(host, "breakfast");
    expect(time(host).value).toBe("");
  });
});

describe("AddMealForm: a template takes the time from the form (#2239)", () => {
  it("now for today, the typed time when changed", async () => {
    const { host, applyTemplate } = await mount(TODAY);
    act(() => [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((r) => r.value === "templates")!.click());
    const add = () => act(async () => host.querySelector<HTMLButtonElement>(`button[aria-label="${t("nutrition.add.addTemplateItem", { name: template.name })}"]`)!.click());
    await add();
    expect(applyTemplate).toHaveBeenLastCalledWith("t1", TODAY, expect.any(String), 1, "2026-12-16T07:10:00.000Z");
    set(time(host), "06:45");
    await add();
    expect(applyTemplate).toHaveBeenLastCalledWith("t1", TODAY, expect.any(String), 1, "2026-12-16T05:45:00.000Z");
  });
});
