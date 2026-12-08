// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Food } from "@wydolni/data/nutrition";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const rice = { id: "f1", name: "Ryż", brand: null, kcal_per_100g: 100, protein_g_per_100g: 2, carbs_g_per_100g: 20, fat_g_per_100g: 1, serving_g: null, piece_g: null } as unknown as Food;

vi.mock("@/lib/ai-status", () => ({ useAiStatus: () => ({ status: { enabled: false } }) }));
vi.mock("@/components/legal/ConsentGate", () => ({ ConsentGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
// The real picker is a big search UI; only its focus contract matters here.
vi.mock("./FoodPicker", () => ({
  FoodPicker: ({ onPickFood, focusSearch }: { onPickFood: (f: Food) => void; focusSearch?: boolean }) => (
    <div>
      <input aria-label="search" autoFocus={focusSearch} />
      <button type="button" onClick={() => onPickFood(rice)}>
        pick
      </button>
    </div>
  ),
}));

import { AddMealForm } from "./AddMealForm";

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

function mount(addMeal = vi.fn(async () => undefined)) {
  const repos = { nutrition: { copyLog: async () => [], addMeal } };
  const data = { day: "2026-12-08", foods: [], recipes: [], templates: [], portions: [], recent: [] };
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(<AddMealForm data={data as never} repos={repos as never} onClose={() => {}} onSaved={() => {}} />));
  return { host, addMeal };
}

const click = (el: Element) => act(() => void (el as HTMLElement).click());
const pick = (host: HTMLElement) => click([...host.querySelectorAll("button")].find((b) => b.textContent === "pick")!);
const press = (el: Element, key: string) => act(() => void el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));

describe("AddMealForm keyboard flow (#1775)", () => {
  it("after a save: announces name and kcal once, shows the search field again and focuses it", async () => {
    const { host, addMeal } = mount();
    expect(document.activeElement).not.toBe(host.querySelector('input[aria-label="search"]'));
    pick(host);
    expect(host.querySelector('input[aria-label="search"]')).toBeNull();
    await act(async () => host.querySelector("form")!.requestSubmit());
    expect(addMeal).toHaveBeenCalledTimes(1);
    const live = host.querySelectorAll('[role="status"]');
    expect(live).toHaveLength(1);
    expect(live[0]!.textContent).toBe("Dodano: Ryż, 100 kcal.");
    expect(live[0]!.getAttribute("aria-live")).toBe("polite");
    expect(document.activeElement).toBe(host.querySelector('input[aria-label="search"]'));
  });

  it("Escape clears the selection without saving and returns focus to the search field", () => {
    const { host, addMeal } = mount();
    pick(host);
    const amount = host.querySelector<HTMLInputElement>('input[inputmode="decimal"]');
    expect(amount).not.toBeNull();
    press(amount!, "Escape");
    expect(addMeal).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(host.querySelector('input[aria-label="search"]'));
  });
});
