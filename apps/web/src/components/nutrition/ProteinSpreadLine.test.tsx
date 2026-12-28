// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { proteinDistribution } from "@wydolni/core/nutrition-week";
import { ProteinSpreadLine } from "./ProteinSpreadLine";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const meals = (breakfastG: number, dinnerG: number) => [
  { slot: "breakfast", proteinG: breakfastG },
  { slot: "dinner", proteinG: dinnerG },
];

let host: HTMLElement | null = null;
function render(spread: ReturnType<typeof proteinDistribution>): HTMLElement {
  host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host as HTMLElement).render(<ProteinSpreadLine spread={spread} />));
  return host;
}
afterEach(() => {
  host?.remove();
  host = null;
});

describe("ProteinSpreadLine", () => {
  it("shows one neutral line for a finished day with a dominant meal", () => {
    const text = render(proteinDistribution(meals(10, 70), true)).querySelector('[data-testid="protein-spread-line"]')?.textContent ?? "";
    expect(text).toContain("88%");
    expect(text).toContain("kolacja");
    expect(text).toContain("70 g z 80 g");
  });

  it("shows the useful-meals count but no dominant-meal line for today and for a balanced day", () => {
    const today = render(proteinDistribution(meals(10, 70), false));
    expect(today.querySelector('[data-testid="protein-spread-line"]')).toBeNull();
    expect(today.querySelector('[data-testid="protein-useful-line"]')?.textContent).toContain("1 z 2");
    host?.remove();
    const balanced = render(proteinDistribution(meals(40, 40), true));
    expect(balanced.querySelector('[data-testid="protein-spread-line"]')).toBeNull();
    expect(balanced.querySelector('[data-testid="protein-useful-line"]')?.textContent).toContain("2 z 2");
  });

  it("stays silent with fewer than two meals and without data", () => {
    expect(render(proteinDistribution([{ slot: "lunch", proteinG: 50 }], true)).textContent).toBe("");
    host?.remove();
    expect(render(null).textContent).toBe("");
  });
});
