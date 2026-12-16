// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Food } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/ai-status", () => ({ useAiStatus: () => ({ status: { enabled: false } }) }));
vi.mock("@/components/legal/ConsentGate", () => ({ ConsentGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("./AiMealPanel", () => ({ AiMealPanel: () => null }));

import { AddMealForm } from "./AddMealForm";
import { MealsCard } from "./MealsCard";
import type { DayData, DayModel, Repos } from "./model";

// #1803: double taps must write once, and a failing repo must show an error without losing typed values.
const rice = { id: "f1", name: "Ryż", brand: null, kcal_per_100g: 130, protein_g: 3, carbs_g: 28, fat_g: 0.3, serving_g: null, piece_g: null, off_code: null } as unknown as Food;
const data = { day: "2026-12-08", foods: [rice], favorites: new Set<string>(), recent: [rice], recipes: [], templates: [], portions: [], lastMeals: [] } as unknown as DayData;
const model = { groups: [] } as unknown as DayModel;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function mountNode(node: React.ReactElement) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(node));
  return host;
}

function repoWith(overrides: Record<string, unknown>) {
  return { nutrition: { copyLog: async () => [], mealTimeSamples: async () => [], eatAgain: async () => [], ...overrides } } as unknown as Repos;
}

describe("AddMealForm save guard", () => {
  it("writes once on two rapid submits and disables the button while pending", async () => {
    let finish: () => void = () => {};
    const addMeal = vi.fn(() => new Promise<void>((r) => (finish = r)));
    const onSaved = vi.fn();
    const host = await mountNode(<AddMealForm data={data} repos={repoWith({ addMeal })} onClose={() => {}} onSaved={onSaved} />);
    act(() => void [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.getAttribute("aria-label")?.includes("Ryż"))!.click());
    const form = host.querySelector("form")!;
    await act(async () => void form.requestSubmit());
    await act(async () => void form.requestSubmit());
    expect(addMeal).toHaveBeenCalledTimes(1);
    expect(host.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
    await act(async () => finish());
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("shows an error and keeps the form when the repo fails", async () => {
    const addMeal = vi.fn().mockRejectedValue(new Error("offline"));
    const onSaved = vi.fn();
    const host = await mountNode(<AddMealForm data={data} repos={repoWith({ addMeal })} onClose={() => {}} onSaved={onSaved} />);
    act(() => void [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.getAttribute("aria-label")?.includes("Ryż"))!.click());
    await act(async () => void host.querySelector("form")!.requestSubmit());
    expect(onSaved).not.toHaveBeenCalled();
    expect(host.textContent).toContain(t("common.saveError"));
    expect(host.querySelector('button[type="submit"]')).not.toBeNull();
    expect(host.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
  });
});

describe("MealsCard copy yesterday guard", () => {
  const label = t("nutrition.meals.copyFromYesterday");
  const find = (host: HTMLElement) => [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.includes(label))!;

  it("copies once on two rapid clicks", async () => {
    let finish: (ids: string[]) => void = () => {};
    const copyMealsTracked = vi.fn(() => new Promise<string[]>((r) => (finish = r)));
    const onSaved = vi.fn();
    const host = await mountNode(<MealsCard data={data} model={model} repos={repoWith({ copyMealsTracked })} onSaved={onSaved} onRemove={() => {}} removed={null} onUndoRemove={() => {}} />);
    await act(async () => void find(host).click());
    await act(async () => void find(host).click());
    expect(copyMealsTracked).toHaveBeenCalledTimes(1);
    expect(find(host).disabled).toBe(true);
    await act(async () => finish(["a", "b"]));
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("shows an error instead of 'nothing to copy' when the copy fails", async () => {
    const copyMealsTracked = vi.fn().mockRejectedValue(new Error("offline"));
    const onSaved = vi.fn();
    const host = await mountNode(<MealsCard data={data} model={model} repos={repoWith({ copyMealsTracked })} onSaved={onSaved} onRemove={() => {}} removed={null} onUndoRemove={() => {}} />);
    await act(async () => void find(host).click());
    expect(onSaved).not.toHaveBeenCalled();
    expect(host.textContent).toContain(t("common.saveError"));
    expect(host.textContent).not.toContain(t("nutrition.meals.copyNothing"));
  });
});

describe("MealsCard copy yesterday undo (#2192)", () => {
  const copyLabel = t("nutrition.meals.copyFromYesterday");
  const button = (host: HTMLElement, label: string) => [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.includes(label));

  it("offers undo after copying and removes exactly the copied entries", async () => {
    const copyMealsTracked = vi.fn(async () => ["c1", "c2"]);
    const removeMeals = vi.fn(async () => undefined);
    const onSaved = vi.fn();
    const host = await mountNode(<MealsCard data={data} model={model} repos={repoWith({ copyMealsTracked, removeMeals })} onSaved={onSaved} onRemove={() => {}} removed={null} onUndoRemove={() => {}} />);
    await act(async () => void button(host, copyLabel)!.click());
    const undo = button(host, t("nutrition.meals.undo"));
    expect(undo).toBeDefined();
    await act(async () => void undo!.click());
    expect(removeMeals).toHaveBeenCalledWith(["c1", "c2"]);
    expect(button(host, t("nutrition.meals.undo"))).toBeUndefined();
  });

  it("no undo when there was nothing to copy", async () => {
    const copyMealsTracked = vi.fn(async () => []);
    const host = await mountNode(<MealsCard data={data} model={model} repos={repoWith({ copyMealsTracked })} onSaved={() => {}} onRemove={() => {}} removed={null} onUndoRemove={() => {}} />);
    await act(async () => void button(host, copyLabel)!.click());
    expect(host.textContent).toContain(t("nutrition.meals.copyNothing"));
    expect(button(host, t("nutrition.meals.undo"))).toBeUndefined();
  });
});
