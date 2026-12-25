import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { WeeklyNutritionSummary } from "@wydolni/core/nutrition-week";
import type { WeekSummaryResult } from "@wydolni/data/nutrition-week-load";
import { WeekPendingLine, WeekSummaryFull } from "./WeekSummaryCard";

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
  energyLeft: null,
};


describe("week summary heading", () => {
  it("names the week it was given, otherwise this week", () => {
    expect(renderToStaticMarkup(<WeekSummaryFull s={summary} current={null} />)).toContain("Ten tydzień");
    const out = renderToStaticMarkup(<WeekSummaryFull s={summary} current={null} title="Poprzedni tydzień" />);
    expect(out).toContain("Poprzedni tydzień");
    expect(out).not.toContain("Ten tydzień");
  });
});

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

  it("shows kcal left, or kcal over, with day coverage", () => {
    const left = { targetKcal: 14000, eatenKcal: 9000, leftKcal: 5000, loggedDays: 4, totalDays: 7 };
    expect(renderToStaticMarkup(<WeekSummaryFull s={{ ...summary, energyLeft: left }} current={null} />)).toMatch(/zostało 5\s?000 kcal \(zapisane dni: 4 z 7\)/);
    const over = { ...left, eatenKcal: 14600, leftKcal: -600 };
    expect(renderToStaticMarkup(<WeekSummaryFull s={{ ...summary, energyLeft: over }} current={null} />)).toContain("o 600 kcal więcej niż tygodniowy cel");
  });
});

describe("carbs by day type (#2241)", () => {
  const current = { fuel: [], strengthFuel: [], observations: [], carbsByDayType: { hardDays: 2, otherDays: 3, hardGPerKg: 5.8, otherGPerKg: 3.9 } } as unknown as WeekSummaryResult;
  const text = "5,8 g/kg w dni mocnych treningów, 3,9 g/kg w pozostałe (2 i 3 dni";
  it("is shown on the user's own card", () => {
    expect(renderToStaticMarkup(<WeekSummaryFull s={summary} current={current} own />)).toContain(text);
  });
  it("is hidden by default, as in the coach hub", () => {
    expect(renderToStaticMarkup(<WeekSummaryFull s={summary} current={current} />)).not.toContain("w dni mocnych treningów");
  });
});

describe("week summary pending line", () => {
  it("asks for the remaining days", () => {
    const out = renderToStaticMarkup(<WeekPendingLine current={{ logged: 2, total: 7, missing: 1, summaryTomorrow: false }} />);
    expect(out).toContain("Zapisz jeszcze 1 dzień");
  });
  it("says tomorrow instead of 0 days when today completes the count", () => {
    const out = renderToStaticMarkup(<WeekPendingLine current={{ logged: 3, total: 7, missing: 0, summaryTomorrow: true }} />);
    expect(out).toContain("pojawi się jutro");
    expect(out).not.toContain("0 dni");
  });
});
