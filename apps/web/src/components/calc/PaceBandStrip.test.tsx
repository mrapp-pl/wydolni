// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { paceBandScenarios } from "@wydolni/core/calculators";
import { PaceBandStrip } from "./PaceBandStrip";

describe("PaceBandStrip (#1104)", () => {
  const scenario = paceBandScenarios({ distanceKm: 10, goalSeconds: 3000, stepKm: 5 })[0]!;
  const html = renderToStaticMarkup(<PaceBandStrip scenario={scenario} heading="10 km, 50:00" />);

  it("renders km and time columns for the plan scenario with a finish row", () => {
    expect(html).toContain("pace-strip");
    expect(html).toContain("10 km, 50:00");
    expect(html).toContain("meta");
    expect(html).toContain(scenario.points[0]!.label);
    expect(html).toContain(scenario.points.at(-1)!.label);
  });

  it("uses no decimal point in distances", () => {
    expect(html).not.toMatch(/\d\.\d+</);
  });
});
