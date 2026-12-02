import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { comparePaceBands } from "@wydolni/core/calculators";
import { PaceBandCompareTable, formatGap } from "./PaceBandCompareTable";
import { readGoalParam } from "./PaceBandTool";

describe("pace band compare", () => {
  it("formats signed gaps", () => {
    expect(formatGap(0)).toBe("0:00");
    expect(formatGap(90)).toBe("+1:30");
    expect(formatGap(-45)).toBe("−0:45");
  });

  it("renders a table with headers and the finish row", () => {
    const c = comparePaceBands({ distanceKm: 10, goalSecondsA: 3000, goalSecondsB: 3300 })!;
    const html = renderToStaticMarkup(<PaceBandCompareTable comparison={c} />);
    expect(html).toContain("<caption");
    expect(html).toContain("+5:00");
    expect(html.match(/<th scope="col"/g)).toHaveLength(5);
  });

  it("drops over-long or missing URL goal values", () => {
    expect(readGoalParam(" 1:50:00 ")).toBe("1:50:00");
    expect(readGoalParam(null)).toBe("");
    expect(readGoalParam("x".repeat(500))).toBe("");
  });
});
