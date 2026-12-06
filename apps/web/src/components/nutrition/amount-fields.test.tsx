import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Food } from "@wydolni/data/nutrition";
import { AmountFields, type AmountState } from "./entry";

const food = { id: "f1", name: "Ryż", serving_g: null, piece_g: null } as unknown as Food;

function state(unit: "g" | "piece", value: number | null): AmountState {
  return {
    units: [unit],
    unit,
    amountText: String(value ?? ""),
    check: { value, error: value === null ? "required" : null },
    limits: { min: 1, max: 5000 },
    entry: null,
    setUnit: () => {},
    setAmountText: () => {},
    reset: () => {},
  } as unknown as AmountState;
}

describe("AmountFields portion slider", () => {
  it("offers the ±10 g slider next to the gram field", () => {
    const html = renderToStaticMarkup(<AmountFields food={food} amount={state("g", 150)} showErrors={false} />);
    expect(html).toContain('type="range"');
    expect(html).toContain("150 g");
    expect(html).toContain("Mniej o 10 g");
    expect(html).toContain("Więcej o 10 g");
  });

  it("falls back to 100 g on the slider while the field is empty or invalid", () => {
    const html = renderToStaticMarkup(<AmountFields food={food} amount={state("g", null)} showErrors={false} />);
    expect(html).toContain("100 g");
  });

  it("does not show the gram slider for pieces and widens the range for large typed values", () => {
    expect(renderToStaticMarkup(<AmountFields food={food} amount={state("piece", 2)} showErrors={false} />)).not.toContain('type="range"');
    expect(renderToStaticMarkup(<AmountFields food={food} amount={state("g", 1800)} showErrors={false} />)).toContain('max="1800"');
  });
});
