// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/ai-status", () => ({ useAiStatus: () => ({ status: { enabled: false } }) }));
vi.mock("@/components/legal/ConsentGate", () => ({ ConsentGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("./AiMealPanel", () => ({ AiMealPanel: () => null }));

import { MealsCard } from "./MealsCard";
import type { DayData, DayModel, Repos } from "./model";

const day = "2026-12-08"; // Warsaw = UTC+1
const meal = (id: string, name: string, meal_type: string, eaten_at: string | null) => ({
  id, day, name, meal_type, eaten_at, kcal: 80, protein_g: 10, carbs_g: 20, fat_g: 5, sugar_g: null, fiber_g: null, sodium_mg: null,
  grams: 150, servings: null, amount_unit: "g", food_id: "f1", recipe_id: null, note: "po bieganiu",
});
const group = (type: string, meals: unknown[]) => ({ type, meals, totals: { kcal: 80, proteinG: 10, carbsG: 20, fatG: 5 }, score: null });
const modelWith = (snackAt: string | null) =>
  ({ groups: [group("breakfast", [meal("m1", "Owsianka", "breakfast", "2026-12-08T06:30:00Z")]), group("snack", [meal("m2", "Jabłko", "snack", snackAt)])], target: null, training: { windows: [], preSession: null } }) as unknown as DayModel;
const data = { day, foods: [], favorites: new Set(), recent: [], recipes: [], templates: [], portions: [], lastMeals: [] } as unknown as DayData;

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
  const updateMeal = vi.fn(async () => ({}));
  const repos = { nutrition: { updateMeal } } as unknown as Repos;
  const render = (model: DayModel) => root!.render(<MealsCard data={data} model={model} repos={repos} onSaved={onSaved} onRemove={() => {}} removed={null} onUndoRemove={() => {}} />);
  const onSaved = vi.fn(() => render(modelWith("2026-12-08T11:15:00Z"))); // the reload after a save
  await act(async () => render(modelWith(null)));
  return { host, updateMeal, onSaved };
}
const addTime = (host: HTMLElement) => host.querySelector<HTMLButtonElement>(`button[aria-label="${t("nutrition.meals.timeline.addTimeFor", { name: "Jabłko" })}"]`);
const field = (host: HTMLElement) => host.querySelector<HTMLInputElement>('input[type="time"]');
const openTimeline = (host: HTMLElement) => act(async () => [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((r) => r.value === "timeline")!.click());
const type = (input: HTMLInputElement, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

describe("meal list rows (#2203)", () => {
  it("lead with the Warsaw time; a meal without one is unchanged and the list has no 'Dodaj godzinę'", async () => {
    const { host } = await mount();
    const names = [...host.querySelectorAll("li span:first-child")].map((s) => s.textContent);
    expect(names).toContain("07:30 · Owsianka");
    expect(names).toContain("Jabłko");
    expect(addTime(host)).toBeNull();
  });
});

describe("add a time from the timeline (#2216)", () => {
  it("saves only the time, moves the meal out of 'Bez godziny' and puts focus on its row", async () => {
    const { host, updateMeal, onSaved } = await mount();
    await openTimeline(host);
    await act(async () => addTime(host)!.click());
    expect(document.activeElement).toBe(field(host));
    await type(field(host)!, "12:15");
    await act(async () => field(host)!.form!.requestSubmit());
    expect(updateMeal).toHaveBeenCalledTimes(1);
    expect(updateMeal).toHaveBeenCalledWith(
      "m2",
      expect.objectContaining({ day, meal_type: "snack", eaten_at: "2026-12-08T11:15:00.000Z", name: "Jabłko", kcal: 80, grams: 150, food_id: "f1", note: "po bieganiu" }),
    );
    expect(onSaved).toHaveBeenCalledTimes(1);
    const sections = [...host.querySelectorAll("section[aria-label]")].map((s) => s.getAttribute("aria-label"));
    expect(sections).toEqual([t("nutrition.meals.timeline.blockLabel", { time: "07:30" }), t("nutrition.meals.timeline.blockLabel", { time: "12:15" })]);
    expect(host.querySelector('[role="status"]')?.textContent).toContain(t("nutrition.meals.timeline.timeAdded", { name: "Jabłko", time: "12:15" }));
    expect(document.activeElement?.id).toBe("meal-edit-m2");
  });

  it("an empty time is an error and saves nothing; Escape closes and returns focus", async () => {
    const { host, updateMeal } = await mount();
    await openTimeline(host);
    await act(async () => addTime(host)!.click());
    await act(async () => field(host)!.form!.requestSubmit());
    expect(host.textContent).toContain(t("nutrition.add.mealTimeInvalid"));
    await act(async () => void field(host)!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(field(host)).toBeNull();
    expect(document.activeElement).toBe(addTime(host));
    expect(updateMeal).not.toHaveBeenCalled();
  });
});
