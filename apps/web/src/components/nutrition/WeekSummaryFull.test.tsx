import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { WeeklyNutritionSummary } from "@wydolni/core/nutrition-week";
import { WeekSummaryFull } from "./WeekSummaryCard";

const summary: WeeklyNutritionSummary = {
  totalDays: 7,
  loggedDays: 5,
  avgKcal: 2200,
  avgTargetKcal: null,
  avgDiffKcal: null,
  avgProteinGPerKg: null,
  hardDays: null,
  inRange: null,
  proteinDays: null,
  partialDays: 0,
  micros: { fiber: null, sodium: null },
};

describe("week summary print", () => {
  it("the card is a print area and has a print button that is itself hidden in print", () => {
    const out = renderToStaticMarkup(<WeekSummaryFull s={summary} current={null} />);
    expect(out).toContain("print-area");
    expect(out).toContain("Drukuj / zapisz jako PDF");
    expect(out).toContain("print:hidden");
  });

  it("shows the partly-logged note only when there are such days", () => {
    expect(renderToStaticMarkup(<WeekSummaryFull s={summary} current={null} />)).not.toContain("zapisane częściowo");
    const out = renderToStaticMarkup(<WeekSummaryFull s={{ ...summary, partialDays: 2 }} current={null} />);
    expect(out).toContain("Dni, które wyglądają na zapisane częściowo: 2");
  });

  it("shows no zero for values that are missing (no target, no protein)", () => {
    const out = renderToStaticMarkup(<WeekSummaryFull s={summary} current={null} />);
    expect(out).not.toMatch(/0 g\/kg/);
    expect(out).not.toContain("NaN");
  });
});
