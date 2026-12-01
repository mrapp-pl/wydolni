import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NextStepPlan } from "./NextStepPlan";

describe("NextStepPlan", () => {
  it.each([
    [5, "/plan-na-cel?cel=5"],
    [10, "/plan-na-cel?cel=10"],
    [21.0975, "/plan-na-cel?cel=21.0975"],
  ])("dystans %s km → %s", (km, href) => {
    expect(renderToStaticMarkup(<NextStepPlan distanceKm={km} />)).toContain(`href="${href}"`);
  });

  it("inny dystans lub brak → link bez parametru", () => {
    for (const km of [8, 42.195, null]) {
      const html = renderToStaticMarkup(<NextStepPlan distanceKm={km} />);
      expect(html).toContain('href="/plan-na-cel"');
      expect(html).not.toContain("cel=");
    }
  });
});
