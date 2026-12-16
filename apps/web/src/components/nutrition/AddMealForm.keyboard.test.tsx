// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Food } from "@wydolni/data/nutrition";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/ai-status", () => ({ useAiStatus: () => ({ status: { enabled: false } }) }));
vi.mock("@/components/legal/ConsentGate", () => ({ ConsentGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("./AiMealPanel", () => ({ AiMealPanel: () => null }));

import { AddMealForm } from "./AddMealForm";
import type { DayData, Repos } from "./model";

const rice = { id: "f1", name: "Ryż", brand: null, kcal_per_100g: 130, protein_g: 3, carbs_g: 28, fat_g: 0.3, serving_g: null, piece_g: null, off_code: null } as unknown as Food;

const data = { day: "2026-12-08", foods: [rice], favorites: new Set<string>(), recent: [rice], recipes: [], templates: [], portions: [] } as unknown as DayData;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function mount() {
  const addMeal = vi.fn(async () => undefined);
  const onSaved = vi.fn();
  const repos = {
    nutrition: { copyLog: async () => [], mealTimeSamples: async () => [], eatAgain: async () => [], foodUsage: async () => new Map(), addMeal },
  } as unknown as Repos;
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(<AddMealForm data={data} repos={repos} onClose={() => {}} onSaved={onSaved} />));
  return { host, addMeal, onSaved };
}

const searchField = (host: HTMLElement) => host.querySelector<HTMLInputElement>('input[enterkeyhint="search"]')!;
const pickRice = (host: HTMLElement) =>
  act(() => void [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.getAttribute("aria-label")?.includes("Ryż"))!.click());
const status = (host: HTMLElement) => host.querySelector('[role="status"]')!;

describe("AddMealForm keyboard flow", () => {
  it("keeps the live region mounted (empty) so the first message is announced", async () => {
    const { host } = await mount();
    expect(status(host).textContent).toBe("");
  });

  it("saves, announces name and kcal once, and returns focus to the search field", async () => {
    const { host, addMeal, onSaved } = await mount();
    pickRice(host);
    expect(searchField(host)).toBeNull();
    const form = host.querySelector("form")!;
    await act(async () => void form.requestSubmit());
    expect(addMeal).toHaveBeenCalledTimes(1);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(status(host).textContent).toBe("Dodano: Ryż, 130 kcal.");
    expect(host.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(document.activeElement).toBe(searchField(host));
  });

  it("Escape drops the picked food and returns to the search field; without a selection it does nothing", async () => {
    const { host } = await mount();
    const esc = () => new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    const before = esc();
    act(() => void searchField(host).dispatchEvent(before));
    expect(before.defaultPrevented).toBe(false);
    pickRice(host);
    const amount = host.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!;
    amount.focus();
    act(() => void amount.dispatchEvent(esc()));
    expect(host.querySelector('input[inputmode="decimal"]')).toBeNull();
    expect(document.activeElement).toBe(searchField(host));
  });
});
