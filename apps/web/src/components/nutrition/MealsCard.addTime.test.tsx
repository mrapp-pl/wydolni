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

// #2216: "Dodaj godzinę" on untimed meals in the timeline view.
const meal = (id: string, name: string, meal_type: string, eaten_at: string | null, kcal: number) => ({
  id,
  day: "2026-12-08",
  name,
  meal_type,
  eaten_at,
  kcal,
  protein_g: 10,
  carbs_g: 20,
  fat_g: 5,
  sugar_g: null,
  fiber_g: null,
  sodium_mg: null,
  grams: 150,
  servings: null,
  amount_unit: "g",
  food_id: "f1",
  recipe_id: null,
  note: "po treningu",
});
const group = (type: string, meals: unknown[], kcal: number) => ({ type, meals, totals: { kcal, proteinG: 10, carbsG: 20, fatG: 5 }, score: null });
const data = { day: "2026-12-08", foods: [], favorites: new Set(), recent: [], recipes: [], templates: [], portions: [], lastMeals: [] } as unknown as DayData;
const breakfast = meal("m1", "Owsianka", "breakfast", "2026-12-08T06:00:00Z", 300);
const modelWith = (snackAt: string | null) =>
  ({ groups: [group("breakfast", [breakfast], 300), group("snack", [meal("m3", "Jabłko", "snack", snackAt, 80)], 80)], target: null }) as unknown as DayModel;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

async function setup() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const updateMeal = vi.fn(async () => ({}));
  const repos = { nutrition: { updateMeal, copyLog: async () => [], mealTimeSamples: async () => [], eatAgain: async () => [] } } as unknown as Repos;
  const render = (model: DayModel, onSaved: () => void) =>
    root!.render(<MealsCard data={data} model={model} repos={repos} onSaved={onSaved} onRemove={() => {}} removed={null} onUndoRemove={() => {}} />);
  const onSaved = vi.fn(() => render(modelWith("2026-12-08T11:15:00Z"), onSaved));
  await act(async () => render(modelWith(null), onSaved));
  const radio = [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((r) => r.value === "timeline")!;
  await act(async () => void radio.click());
  const addTime = () => host.querySelector<HTMLButtonElement>(`button[aria-label="${t("nutrition.meals.timeline.addTimeFor", { name: "Jabłko" })}"]`);
  return { host, updateMeal, onSaved, addTime };
}

describe("MealsCard: add a time to an untimed meal", () => {
  it("offers the action only in 'Bez godziny'; saving keeps the meal and moves it onto the timeline", async () => {
    const { host, updateMeal, onSaved, addTime } = await setup();
    expect(host.querySelectorAll(`button[aria-label^="${t("nutrition.meals.timeline.addTime")}"]`)).toHaveLength(1);
    await act(async () => addTime()!.click());
    const input = host.querySelector<HTMLInputElement>('input[type="time"]')!;
    expect(document.activeElement).toBe(input);
    await act(async () => type(input, "12:15"));
    await act(async () => input.form!.requestSubmit());

    expect(updateMeal).toHaveBeenCalledTimes(1);
    expect(updateMeal).toHaveBeenCalledWith(
      "m3",
      expect.objectContaining({ day: "2026-12-08", meal_type: "snack", eaten_at: "2026-12-08T11:15:00.000Z", name: "Jabłko", kcal: 80, grams: 150, food_id: "f1", note: "po treningu" }),
    );
    expect(onSaved).toHaveBeenCalledTimes(1);
    const sections = [...host.querySelectorAll("section[aria-label]")].map((s) => s.getAttribute("aria-label"));
    expect(sections).not.toContain(t("nutrition.meals.timeline.untimed"));
    expect(sections).toContain(t("nutrition.meals.timeline.blockLabel", { time: "12:15" }));
    expect(host.querySelector('[role="status"]')?.textContent).toContain(t("nutrition.meals.timeline.timeAdded", { name: "Jabłko", time: "12:15" }));
    expect(document.activeElement?.id).toBe("meal-edit-m3");
  });

  it("does not save an invalid or empty time and shows the shared time error", async () => {
    const { host, updateMeal, addTime } = await setup();
    await act(async () => addTime()!.click());
    const input = host.querySelector<HTMLInputElement>('input[type="time"]')!;
    await act(async () => input.form!.requestSubmit());
    expect(host.textContent).toContain(t("nutrition.add.timeInvalid"));
    await act(async () => type(input, "25:99"));
    await act(async () => input.form!.requestSubmit());
    expect(updateMeal).not.toHaveBeenCalled();
  });

  it("Escape and Cancel close without saving and return focus to the meal's button", async () => {
    const { host, updateMeal, addTime } = await setup();
    await act(async () => addTime()!.click());
    const input = host.querySelector<HTMLInputElement>('input[type="time"]')!;
    await act(async () => void input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(host.querySelector('input[type="time"]')).toBeNull();
    expect(document.activeElement).toBe(addTime());

    await act(async () => addTime()!.click());
    const cancel = [...host.querySelectorAll("button")].find((b) => b.textContent === t("common.cancel"))!;
    await act(async () => cancel.click());
    expect(host.querySelector('input[type="time"]')).toBeNull();
    expect(document.activeElement).toBe(addTime());
    expect(updateMeal).not.toHaveBeenCalled();
  });
});
