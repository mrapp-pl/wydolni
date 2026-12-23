// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStore } from "@wydolni/data/store";
import { nutritionReposFor, useDayData } from "./model";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = "2026-12-02";
let host: HTMLElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function setup() {
  const repos = nutritionReposFor(memoryStore());
  const meals = vi.spyOn(repos.nutrition, "mealsForDay");
  const wellness = vi.spyOn(repos.wellness, "range");
  function Probe({ health }: { health: boolean | null }) {
    const { data } = useDayData(repos, DAY, health);
    return <p>{data ? "loaded" : "loading"}</p>;
  }
  const show = (health: boolean | null) => act(async () => root.render(<Probe health={health} />));
  return { show, meals, wellness };
}

describe("food day while the consents are loading", () => {
  it("reads the food log at once, health data only after the consent, and nothing twice", async () => {
    const { show, meals, wellness } = setup();
    await show(null);
    expect(meals).toHaveBeenCalledTimes(1);
    expect(wellness).not.toHaveBeenCalled();
    expect(host.textContent).toBe("loading");
    await show(true);
    expect(host.textContent).toBe("loaded");
    expect(meals).toHaveBeenCalledTimes(1);
    expect(wellness).toHaveBeenCalledTimes(1);
  });

  it("never reads health data without the consent", async () => {
    const { show, wellness } = setup();
    await show(null);
    await show(false);
    expect(host.textContent).toBe("loaded");
    expect(wellness).not.toHaveBeenCalled();
  });
});
