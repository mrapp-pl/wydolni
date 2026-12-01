import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlanSummaryView } from "./PlanSummaryCard";

describe("PlanSummaryView", () => {
  it("pokazuje liczby i tekst do skopiowania z linkiem do /plan-na-cel", () => {
    const html = renderToStaticMarkup(<PlanSummaryView summary={{ runs: 30, totalKm: 150.5, longestKm: 21.1, weekStreak: 10, plannedDone: 28, plannedTotal: 32 }} />);
    expect(html).toContain("30 biegów");
    expect(html).toContain("150,5 km");
    expect(html).toContain("28 z 32");
    expect(html).toContain("https://www.wydolni.pl/plan-na-cel");
    expect(html).toContain("Skopiuj podsumowanie");
  });
});
