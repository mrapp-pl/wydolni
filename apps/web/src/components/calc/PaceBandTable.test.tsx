// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { paceBandScenarios } from "@wydolni/core/calculators";
import { PaceBandTable } from "./PaceBandTable";

describe("PaceBandTable distance labels (#280)", () => {
  it("uses a decimal comma for the halfway point and the 2.5 km step", () => {
    const half = renderToStaticMarkup(<PaceBandTable scenarios={paceBandScenarios({ distanceKm: 21.0975, goalSeconds: 6300 })} />);
    expect(half).toContain("10,55 km");
    expect(half).not.toMatch(/\d\.\d+ km/);
    const short = renderToStaticMarkup(<PaceBandTable scenarios={paceBandScenarios({ distanceKm: 5, goalSeconds: 1500, stepKm: 1 })} />);
    expect(short).toContain("2,5 km");
    expect(short).not.toMatch(/\d\.\d+ km/);
  });
});
