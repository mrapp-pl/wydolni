// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/ai-status", () => ({ useAiStatus: () => ({ status: { enabled: false } }) }));
vi.mock("@/components/legal/ConsentGate", () => ({ ConsentGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("./AiMealPanel", () => ({ AiMealPanel: () => null }));

import { MealsCard, QUICK_TEMPLATE_LIMIT } from "./MealsCard";
import type { DayData, DayModel, Repos } from "./model";

const tpl = (n: number) => ({
  id: `t${n}`,
  name: `Szablon ${n}`,
  meal_type: "breakfast",
  items: [{ name: "Owsianka", kcal: 300 + n }],
});
const templates = [1, 2, 3, 4, 5].map(tpl);
const data = { day: "2026-12-08", foods: [], favorites: new Set(), recent: [], recipes: [], templates, portions: [], lastMeals: [] } as unknown as DayData;
const model = { groups: [], target: null, training: { windows: [], preSession: null } } as unknown as DayModel;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("MealsCard quick templates", () => {
  it("adds a template in one tap, offers undo and caps the list", async () => {
    const applyTemplateTracked = vi.fn(async () => ["a", "b"]);
    const removeMeals = vi.fn(async () => 0);
    const onSaved = vi.fn();
    const repos = { nutrition: { applyTemplateTracked, removeMeals } } as unknown as Repos;
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => root!.render(<MealsCard data={data} model={model} repos={repos} onSaved={onSaved} onRemove={() => {}} removed={null} onUndoRemove={() => {}} />));

    const buttons = [...host.querySelectorAll<HTMLButtonElement>("button")].filter((b) => b.getAttribute("aria-label")?.startsWith(t("nutrition.add.addTemplateItem", { name: "" })));
    expect(buttons).toHaveLength(QUICK_TEMPLATE_LIMIT);

    await act(async () => buttons[0]!.click());
    expect(applyTemplateTracked).toHaveBeenCalledWith("t1", "2026-12-08", null, 1, null);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain(t("nutrition.add.templateAdded", { name: "Szablon 1" }));

    const undo = [...host.querySelectorAll("button")].find((b) => b.textContent === t("nutrition.meals.undo"))!;
    await act(async () => undo.click());
    expect(removeMeals).toHaveBeenCalledWith(["a", "b"]);
  });
});
