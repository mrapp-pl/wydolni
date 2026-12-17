import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { DayStatusStrip } from "./DayStatusStrip";

const cell = { logged: true, completeness: "partial", training: "planned", weightKg: null, sleepLogged: true } as unknown as NutritionCalendarCell;

describe("DayStatusStrip", () => {
  it("shows a word and a shape for each item", () => {
    const html = renderToStaticMarkup(<DayStatusStrip cell={cell} health />);
    expect(html).toContain("Jedzenie: częściowo");
    expect(html).toContain("Trening: zaplanowany");
    expect(html).toContain("Waga: brak");
    expect(html).toContain("Sen: zapisany");
    expect(html).toContain("◐");
  });
  it("hides weight and sleep without health consent", () => {
    const html = renderToStaticMarkup(<DayStatusStrip cell={cell} health={false} />);
    expect(html).not.toContain("Waga");
    expect(html).not.toContain("Sen:");
  });
});
