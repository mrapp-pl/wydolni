import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CalcHub } from "./CalcHub";
import { CALC_GOALS } from "./goals";

describe("CalcHub (#966, decision 63)", () => {
  const html = renderToStaticMarkup(<CalcHub basePath="/kalkulatory" />);

  it("has one disclosure per goal and no nested 'show all' disclosure", () => {
    expect(html.match(/<details/g)?.length).toBe(CALC_GOALS.length);
    expect(html).not.toContain("Pokaż wszystkie");
  });

  it("separates the 'all by goal' heading from the first disclosure", () => {
    expect(html).not.toMatch(/-mb-1[^>]*>Wszystkie kalkulatory według celu/);
  });
});
