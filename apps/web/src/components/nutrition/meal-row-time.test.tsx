// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Meal } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/ai-status", () => ({ useAiStatus: () => ({ status: { enabled: false } }) }));
vi.mock("@/components/legal/ConsentGate", () => ({ ConsentGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("./AiMealPanel", () => ({ AiMealPanel: () => null }));

import { MealsCard } from "./MealsCard";
import type { DayData, DayModel, Repos } from "./model";

// #2203: the meal list shows the eating time before the name; untimed rows stay unchanged.
const day = "2026-12-16";
const meal = (id: string, name: string, eaten_at: string | null): Meal =>
  ({ id, day, meal_type: "breakfast", name, kcal: 400, protein_g: 10, carbs_g: 60, fat_g: 8, grams: 300, servings: null, amount_unit: null, eaten_at, created_at: "2026-12-16T05:00:00Z" }) as unknown as Meal;
const timed = meal("m1", "Owsianka", "2026-12-16T06:30:00.000Z"); // 07:30 in Warsaw
const untimed = meal("m2", "Kawa", null);
const data = { day, foods: [], favorites: new Set<string>(), recent: [], recipes: [], templates: [], portions: [], lastMeals: [] } as unknown as DayData;
const model = {
  groups: [{ type: "breakfast", meals: [timed, untimed], totals: { kcal: 800, protein_g: 20, carbs_g: 120, fat_g: 16 }, notes: [] }],
} as unknown as DayModel;
const repos = { nutrition: { copyLog: async () => [], mealTimeSamples: async () => [], eatAgain: async () => [] } } as unknown as Repos;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("meal list rows with a time (#2203)", () => {
  it("leads a timed row with the Warsaw time in a <time> element and leaves an untimed row as it was", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => root!.render(<MealsCard data={data} model={model} repos={repos} onSaved={() => {}} onRemove={() => {}} removed={null} onUndoRemove={() => {}} />));
    const section = host.querySelector(`section[aria-label="${t("nutrition.meals.types.breakfast")}"]`)!;
    const rows = [...section.querySelectorAll("li")];
    const owsianka = rows.find((r) => r.textContent?.includes("Owsianka"))!;
    const time = owsianka.querySelector("time");
    expect(time?.textContent).toBe("07:30");
    expect(time?.getAttribute("dateTime")).toBe(timed.eaten_at);
    // read in order: meal type section → time → name
    expect(owsianka.textContent?.indexOf("07:30")).toBeLessThan(owsianka.textContent!.indexOf("Owsianka"));
    const kawa = rows.find((r) => r.textContent?.includes("Kawa"))!;
    expect(kawa.querySelector("time")).toBeNull();
  });
});
