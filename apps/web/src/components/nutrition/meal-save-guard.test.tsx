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
const model = { groups: [], training: { windows: [], preSession: null } } as unknown as DayModel;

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
  return { nutrition: { copyLog: async () => [], mealTimeSamples: async () => [], eatAgain: async () => [], foodUsage: async () => new Map(), ...overrides } } as unknown as Repos;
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

describe("MealsCard copy undo (#2192)", () => {
  const button = (host: HTMLElement, label: string) => [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.includes(label));
  const undoLabel = t("nutrition.meals.undo");
  const lastBreakfast = { type: "breakfast", fromDay: "2026-12-07", names: ["Owsianka"], kcal: 400, count: 1 };
  const render = (repos: Repos) =>
    mountNode(<MealsCard data={{ ...data, lastMeals: [lastBreakfast] } as unknown as DayData} model={model} repos={repos} onSaved={() => {}} onRemove={() => {}} removed={null} onUndoRemove={() => {}} />);

  it.each([
    ["Kopiuj z wczoraj", t("nutrition.meals.copyFromYesterday")],
    ["Jak ostatnio", t("nutrition.meals.lastAdd")],
  ])("%s offers one undo that removes exactly the copied entries", async (_name, label) => {
    const copyMealsTracked = vi.fn(async () => ["c1", "c2"]);
    const removeMeals = vi.fn(async () => undefined);
    const host = await render(repoWith({ copyMealsTracked, removeMeals }));
    const start = label === t("nutrition.meals.lastAdd") ? host.querySelector<HTMLButtonElement>(`button[aria-label^="${label}: "]`) : button(host, label);
    await act(async () => void start!.click());
    await act(async () => void button(host, undoLabel)!.click());
    expect(removeMeals).toHaveBeenCalledTimes(1);
    expect(removeMeals).toHaveBeenCalledWith(["c1", "c2"]);
    expect(button(host, undoLabel)).toBeUndefined();
  });

  it("nothing to copy → no undo", async () => {
    const host = await render(repoWith({ copyMealsTracked: vi.fn(async () => []) }));
    await act(async () => void button(host, t("nutrition.meals.copyFromYesterday"))!.click());
    expect(host.textContent).toContain(t("nutrition.meals.copyNothing"));
    expect(button(host, undoLabel)).toBeUndefined();
  });
});

describe("saved meal templates", () => {
  const withTemplate = { ...data, templates: [{ id: "tpl1", name: "Śniadanie", items: [] }] } as unknown as DayData;
  async function openRemove(removeTemplate: () => Promise<unknown>, onSaved = vi.fn()) {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    const host = await mountNode(<AddMealForm data={withTemplate} repos={repoWith({ removeTemplate })} onClose={() => {}} onSaved={onSaved} />);
    const click = (find: (b: HTMLButtonElement) => boolean) => act(async () => [...host.querySelectorAll("button")].find(find)!.click());
    await act(async () => host.querySelector<HTMLInputElement>('input[type="radio"][value="templates"]')!.click());
    await click((b) => b.getAttribute("aria-label") === t("nutrition.add.removeTemplate", { name: "Śniadanie" }));
    return { host, onSaved, confirm: () => click((b) => b.closest("dialog") !== null && b.textContent === t("common.remove")) };
  }

  it("removing asks first", async () => {
    const removeTemplate = vi.fn().mockResolvedValue(undefined);
    const { onSaved, confirm } = await openRemove(removeTemplate);
    expect(removeTemplate).not.toHaveBeenCalled();
    await confirm();
    expect(removeTemplate).toHaveBeenCalledWith("tpl1");
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("a failed removal says so", async () => {
    const { host, onSaved, confirm } = await openRemove(vi.fn().mockRejectedValue(new Error("offline")));
    await confirm();
    expect(host.textContent).toContain(t("common.saveError"));
    expect(onSaved).not.toHaveBeenCalled();
  });
});
