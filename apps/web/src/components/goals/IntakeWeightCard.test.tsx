import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { IntakeWeightLine } from "@wydolni/core/intake-weight";
import { IntakeWeightCard } from "./IntakeWeightCard";

const base: IntakeWeightLine = {
  show: true,
  intake: "above",
  trend: "flat",
  gapKcal: 150,
  avgIntakeKcal: 2450,
  tdeeKcal: 2300,
  loggedDays: 6,
  windowDays: 7,
  weighIns: 5,
  trendKgPerWeek: 0.02,
  partialLogging: false,
  consistent: false,
};

describe("IntakeWeightCard (#1464)", () => {
  it("shows one neutral sentence, the numbers in a disclosure and the no-change note", () => {
    const html = renderToStaticMarkup(<IntakeWeightCard line={base} />);
    expect(html).toContain("ok. 150 kcal powyżej");
    expect(html).toContain("Trend wagi jest płaski.");
    expect(html).toContain("<details>");
    expect(html).toContain("2450");
    expect(html).toContain("nie zmienia celu");
  });

  it("adds the coverage caveat only for partial logging", () => {
    expect(renderToStaticMarkup(<IntakeWeightCard line={base} />)).not.toContain("Zapisano 4 z 7");
    const html = renderToStaticMarkup(<IntakeWeightCard line={{ ...base, partialLogging: true, loggedDays: 4 }} />);
    expect(html).toContain("Zapisano 4 z 7 dni");
  });

  it("uses the 'near' wording without a kcal gap", () => {
    const html = renderToStaticMarkup(<IntakeWeightCard line={{ ...base, intake: "near", gapKcal: 20, consistent: true }} />);
    expect(html).toContain("zbliżone do szacowanego");
    expect(html).toContain("Jedno z drugim się zgadza.");
  });
});
