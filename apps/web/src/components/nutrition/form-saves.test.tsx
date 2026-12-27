// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Food, Meal } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";
import { FoodsCard } from "./FoodsCard";
import { MealEditForm } from "./MealEditForm";
import { WellnessCard } from "./WellnessCard";
import type { DayData, DayModel, Repos } from "./model";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const day = "2026-12-08";
const oats = {
  id: "f1", name: "Owsianka", brand: null, kcal_per_100g: 366.25, protein_g_per_100g: 0.35, carbs_g_per_100g: 60, fat_g_per_100g: 7,
  serving_g: 200, piece_g: null, glycemic_index: null, off_code: null,
} as unknown as Food;
const data = {
  day, foods: [oats], favorites: new Set<string>(), recent: [], recipes: [], templates: [], portions: [], lastMeals: [],
  wellness: [{ id: "w1", day, weight_kg: 71.35, sleep_minutes: 437, hrv_ms: 61.24, resting_hr: 48, steps: 9000, readiness: null }],
} as unknown as DayData;
const model = { trend: { points: [], avg7: null, avg28: null, change: null }, recovery: { flags: [], status: "ok" }, baseline: {} } as unknown as DayModel;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function mount(node: React.ReactElement) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(node));
  return host;
}

const button = (host: HTMLElement, text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === text)!;
const input = (host: HTMLElement, label: string) => {
  const el = [...host.querySelectorAll("label")].find((l) => l.textContent?.startsWith(label))!;
  return document.getElementById(el.htmlFor) as HTMLInputElement;
};
async function type(el: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const repos = (nutrition: Record<string, unknown>, wellness: Record<string, unknown> = {}) => ({ nutrition, wellness }) as unknown as Repos;

describe("own product form", () => {
  async function openForm(addFood: () => Promise<unknown>, onSaved = vi.fn()) {
    const host = await mount(<FoodsCard data={data} repos={repos({ addFood })} onSaved={onSaved} />);
    await act(async () => button(host, t("nutrition.foods.add")).click());
    await type(input(host, t("nutrition.foods.name")), "Kasza");
    await type(input(host, t("nutrition.foods.kcal")), "350");
    return { host, onSaved, form: host.querySelector("form")! };
  }

  it("adds one product on a double submit", async () => {
    let finish: () => void = () => {};
    const addFood = vi.fn(() => new Promise<void>((r) => (finish = r)));
    const { form, onSaved } = await openForm(addFood);
    await act(async () => form.requestSubmit());
    await act(async () => form.requestSubmit());
    expect(addFood).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("keeps the typed values and says the save failed", async () => {
    const { host, form, onSaved } = await openForm(vi.fn().mockRejectedValue(new Error("offline")));
    await act(async () => form.requestSubmit());
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(t("common.saveError"));
    expect(input(host, t("nutrition.foods.name")).value).toBe("Kasza");
    expect(onSaved).not.toHaveBeenCalled();
  });
});

describe("rounded fields", () => {
  it("day measurements: correcting the weight leaves imported sleep and HRV alone", async () => {
    const saveDay = vi.fn(async () => undefined);
    const host = await mount(<WellnessCard data={data} model={model} repos={repos({}, { saveDay })} onSaved={vi.fn()} />);
    await type(input(host, t("nutrition.wellness.weight")), "71");
    await act(async () => host.querySelector("form")!.requestSubmit());
    expect(saveDay).toHaveBeenCalledWith(day, { weight_kg: 71 });
  });

  it("day measurements: a cleared field is still removed", async () => {
    const saveDay = vi.fn(async () => undefined);
    const host = await mount(<WellnessCard data={data} model={model} repos={repos({}, { saveDay })} onSaved={vi.fn()} />);
    await type(input(host, t("nutrition.wellness.sleep")), "");
    await act(async () => host.querySelector("form")!.requestSubmit());
    expect(saveDay).toHaveBeenCalledWith(day, { sleep_minutes: null });
  });

  it("own product: renaming keeps the exact nutrients", async () => {
    const updateFood = vi.fn(async () => undefined);
    const host = await mount(<FoodsCard data={data} repos={repos({ updateFood })} onSaved={vi.fn()} />);
    await act(async () => host.querySelector<HTMLButtonElement>(`button[aria-label="${t("nutrition.foods.edit", { name: "Owsianka" })}"]`)!.click());
    await type(input(host, t("nutrition.foods.name")), "Owsianka górska");
    await act(async () => host.querySelector("form")!.requestSubmit());
    expect(updateFood).toHaveBeenCalledWith("f1", expect.objectContaining({ name: "Owsianka górska", kcal_per_100g: 366.25, protein_g_per_100g: 0.35 }));
  });

  it("meal: a quarter of a portion stays a quarter when only the time changes", async () => {
    const updateMeal = vi.fn<(id: string, patch: { servings?: number }) => Promise<void>>(async () => undefined);
    const meal = { id: "m1", day, meal_type: "breakfast", name: "Owsianka", food_id: "f1", recipe_id: null, amount_unit: "serving", servings: 0.25, grams: 50, kcal: 183, eaten_at: null } as unknown as Meal;
    const host = await mount(<MealEditForm meal={meal} data={data} repos={repos({ updateMeal })} onDone={vi.fn()} />);
    await type(input(host, t("nutrition.add.mealTime")), "08:15");
    await act(async () => host.querySelector("form")!.requestSubmit());
    expect(updateMeal.mock.calls[0]![1]).toMatchObject({ servings: 0.25, grams: 50 });
  });

  it("meal: 33.35 g stays 33.35 g when only the time changes, and a new amount is used", async () => {
    const updateMeal = vi.fn<(id: string, patch: { grams?: number }) => Promise<void>>(async () => undefined);
    const meal = { id: "m1", day, meal_type: "breakfast", name: "Owsianka", food_id: "f1", recipe_id: null, amount_unit: "g", servings: null, grams: 33.35, kcal: 122, eaten_at: null } as unknown as Meal;
    const host = await mount(<MealEditForm meal={meal} data={data} repos={repos({ updateMeal })} onDone={vi.fn()} />);
    expect(input(host, t("nutrition.add.amount")).value).toBe("33,4");
    await type(input(host, t("nutrition.add.mealTime")), "08:15");
    await act(async () => host.querySelector("form")!.requestSubmit());
    await type(input(host, t("nutrition.add.amount")), "40");
    await act(async () => host.querySelector("form")!.requestSubmit());
    expect(updateMeal.mock.calls.map((c) => c[1].grams)).toEqual([33.35, 40]);
  });
});

describe("own product list", () => {
  it("stars two products tapped one right after the other", async () => {
    const toggleFavorite = vi.fn(() => new Promise<void>(() => {}));
    const two = { ...data, foods: [oats, { ...oats, id: "f2", name: "Kasza" }] } as unknown as DayData;
    const host = await mount(<FoodsCard data={two} repos={repos({ toggleFavorite })} onSaved={vi.fn()} />);
    for (const name of ["Owsianka", "Kasza"])
      await act(async () => host.querySelector<HTMLButtonElement>(`button[aria-label="${t("nutrition.add.favoriteToggle", { name })}"]`)!.click());
    expect(toggleFavorite.mock.calls).toEqual([["f1"], ["f2"]]);
  });
});

describe("removing an own product", () => {
  it("asks first", async () => {
    HTMLDialogElement.prototype.showModal ||= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close ||= function (this: HTMLDialogElement) { this.removeAttribute("open"); };
    const removeFood = vi.fn(async () => undefined);
    const host = await mount(<FoodsCard data={data} repos={repos({ removeFood })} onSaved={vi.fn()} />);
    await act(async () => host.querySelector<HTMLButtonElement>(`button[aria-label="${t("nutrition.removeItem", { name: "Owsianka" })}"]`)!.click());
    expect(removeFood).not.toHaveBeenCalled();
    const dialog = document.querySelector("dialog[open]")!;
    expect(dialog.textContent).toContain("Usunąć produkt „Owsianka”?");
    await act(async () => [...dialog.querySelectorAll("button")].at(-1)!.click());
    expect(removeFood).toHaveBeenCalledWith("f1");
  });
});
