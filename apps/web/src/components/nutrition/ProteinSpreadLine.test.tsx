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

  it("stays silent for today (partial day), a balanced day and no data", () => {
    expect(render(proteinDistribution(meals(10, 70), false)).textContent).toBe("");
    expect(render(proteinDistribution(meals(40, 40), true)).textContent).toBe("");
    expect(render(null).textContent).toBe("");
  });
});
