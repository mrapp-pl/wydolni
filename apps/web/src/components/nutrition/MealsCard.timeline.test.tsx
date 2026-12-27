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

const meal = (id: string, name: string, meal_type: string, eaten_at: string | null, kcal: number) => ({
  id,
  name,
  meal_type,
  eaten_at,
  kcal,
  protein_g: 10,
  carbs_g: 20,
  fat_g: 5,
  grams: null,
  servings: null,
  amount_unit: "g",
  recipe_id: null,
});

// December: Europe/Warsaw is UTC+1.
const breakfast = meal("m1", "Owsianka", "breakfast", "2026-12-08T06:00:00Z", 300);
const dinner = meal("m2", "Makaron", "dinner", "2026-12-08T17:30:00Z", 600);
const snack = meal("m3", "Jabłko", "snack", null, 80);
const group = (type: string, meals: unknown[], kcal: number) => ({ type, meals, totals: { kcal, proteinG: 10, carbsG: 20, fatG: 5 }, score: null });

const data = { day: "2026-12-08", foods: [], favorites: new Set(), recent: [], recipes: [], templates: [], portions: [], lastMeals: [] } as unknown as DayData;
const model = { groups: [group("breakfast", [breakfast], 300), group("dinner", [dinner], 600), group("snack", [snack], 80)], target: null, training: { windows: [], preSession: null } } as unknown as DayModel;
const repos = { nutrition: { copyLog: async () => [], mealTimeSamples: async () => [], eatAgain: async () => [] } } as unknown as Repos;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function mount(shown: DayModel = model) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(<MealsCard data={data} model={shown} repos={repos} onSaved={() => {}} onRemove={() => {}} removed={null} onUndoRemove={() => {}} />));
  return host;
}

describe("MealsCard timeline view", () => {
  it("lists by type first, then switches to a time-ordered timeline with a marked gap and untimed meals last", async () => {
    const host = await mount();
    expect(host.textContent).not.toContain(t("nutrition.meals.timeline.untimed"));
    const radio = [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((r) => r.value === "timeline")!;
    await act(async () => void radio.click());
    const blocks = [...host.querySelectorAll("section[aria-label]")].map((s) => s.getAttribute("aria-label"));
    expect(blocks).toEqual([
      t("nutrition.meals.timeline.blockLabel", { time: "07:00" }),
      t("nutrition.meals.timeline.blockLabel", { time: "18:30" }),
      t("nutrition.meals.timeline.untimed"),
    ]);
    expect(host.textContent).toContain(t("nutrition.meals.timeline.gap", { duration: "11 h 30 min" }));
    expect(host.textContent).toContain("Jabłko");
  });

  it("places a hard session between the meals and marks the meal eaten after it in words", async () => {
    const session = { sport: "run", startIso: "2026-12-08T14:30:00Z", startMin: 930, durationMin: 90 };
    const window = { session, parts: [{ session, startMin: 930, endMin: 1020 }], startMin: 930, sessionEndMin: 1020, windowEndMin: 1260, shownEndMin: 1260 };
    const host = await mount({ ...model, training: { windows: [window], preSession: null } } as unknown as DayModel);
    const radio = [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((r) => r.value === "timeline")!;
    await act(async () => void radio.click());
    expect([...host.querySelectorAll("h3")].map((h) => h.textContent)).toEqual(["07:00", "Bieg 15:30–17:00", `18:30${t("nutrition.meals.timeline.afterTraining")}`, t("nutrition.meals.timeline.untimed")]);
    expect(host.textContent).toContain(t("nutrition.meals.timeline.sessionWindow", { until: "21:00" }));
    expect(host.textContent).toContain(t("nutrition.meals.timeline.gapMeals", { duration: "11 h 30 min" }));
  });
});
