// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { FoodToday } from "./TodayCard";
import { WaterCard } from "@/components/nutrition/WaterCard";
import type { DayData, DayModel, Repos } from "@/components/nutrition/model";
import type { FoodTodayData } from "./model";

vi.mock("@/components/nutrition/WaterStrip", () => ({ WaterStrip: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement | null = null;
let root: Root | null = null;
function mount(node: React.ReactElement): HTMLElement {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(node));
  return host;
}
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  host = root = null;
});

async function click(el: Element) {
  await act(async () => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

const food: FoodTodayData = {
  kcal: { eaten: 500, target: 2000, ratio: 0.25, remaining: 1500 },
  macros: [],
  meals: [],
  water: { ml: 250, target: 2000 },
};

describe("Today food card: water quick-add (#1804)", () => {
  it("shows an error and keeps the total when saving fails", async () => {
    const onAddWater = vi.fn().mockRejectedValue(new Error("offline"));
    const el = mount(<FoodToday food={food} primary onAddWater={onAddWater} />);
    const button = el.querySelector(`button[aria-label="${t("nutrition.water.addLabel", { ml: 250 })}"]`);
    expect(button).not.toBeNull();
    await click(button as Element);
    expect(onAddWater).toHaveBeenCalledWith(250);
    expect(el.textContent).toContain(t("common.saveError"));
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
  });

  it("shows no error after a successful save", async () => {
    const onAddWater = vi.fn().mockResolvedValue(undefined);
    const el = mount(<FoodToday food={food} primary onAddWater={onAddWater} />);
    await click(el.querySelector(`button[aria-label="${t("nutrition.water.addLabel", { ml: 250 })}"]`) as Element);
    expect(el.textContent).not.toContain(t("common.saveError"));
  });
});

describe("Nutrition water card (#1804)", () => {
  const data = { day: "2026-12-08", waterMl: 500 } as unknown as DayData;
  const model = { waterTargetMl: 2000, waterMlPerKg: 33, weightKg: 70 } as unknown as DayModel;
  const addLabel = t("nutrition.water.addLabel", { ml: 250 });

  it("shows an error and does not refresh when addWater fails", async () => {
    const addWater = vi.fn().mockRejectedValue(new Error("offline"));
    const onSaved = vi.fn();
    const repos = { nutrition: { addWater } } as unknown as Repos;
    const el = mount(<WaterCard data={data} model={model} repos={repos} onSaved={onSaved} />);
    await click(el.querySelector(`button[aria-label="${addLabel}"]`) as Element);
    expect(addWater).toHaveBeenCalledWith("2026-12-08", 250);
    expect(onSaved).not.toHaveBeenCalled();
    expect(el.textContent).toContain(t("common.saveError"));
  });

  it("refreshes once after a successful save and ignores a second tap while pending", async () => {
    let finish: () => void = () => {};
    const addWater = vi.fn().mockReturnValue(new Promise<void>((r) => (finish = r)));
    const onSaved = vi.fn();
    const repos = { nutrition: { addWater } } as unknown as Repos;
    const el = mount(<WaterCard data={data} model={model} repos={repos} onSaved={onSaved} />);
    const button = el.querySelector(`button[aria-label="${addLabel}"]`) as HTMLButtonElement;
    await click(button);
    expect(button.disabled).toBe(true);
    await click(button);
    expect(addWater).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(el.textContent).not.toContain(t("common.saveError"));
  });
});
