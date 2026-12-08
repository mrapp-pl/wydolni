// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { dayExtrasTotals } from "@wydolni/core/meals";
import { ExtrasLine } from "./DayTargetCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement | null = null;
function render(rows: Parameters<typeof dayExtrasTotals>[0]): HTMLElement {
  host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host as HTMLElement).render(<ExtrasLine extras={dayExtrasTotals(rows)} />));
  return host;
}
afterEach(() => {
  host?.remove();
  host = null;
});

describe("ExtrasLine", () => {
  it("shows totals and a coverage note when some meals lack a value", () => {
    const text = render([{ fiber_g: 5, sugar_g: 10, sodium_mg: 400 }, { fiber_g: null, sugar_g: 2, sodium_mg: null }]).textContent ?? "";
    expect(text).toContain("5 g");
    expect(text).toContain("12 g");
    expect(text).toContain("400 mg");
    expect(text).toContain("1 z 2 posiłków");
  });

  it("renders nothing for an empty day or when no meal has any value", () => {
    expect(render([]).textContent).toBe("");
    host?.remove();
    expect(render([{}, {}]).textContent).toBe("");
  });

  it("uses no target or judgement wording", () => {
    const text = (render([{ fiber_g: 1, sugar_g: 50, sodium_mg: 5000 }]).textContent ?? "").toLowerCase();
    for (const word of ["norma", "za dużo", "cel", "zalecen", "powinn"]) expect(text).not.toContain(word);
  });
});
