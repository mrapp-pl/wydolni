import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SleepNightsStrip } from "./SleepNightsStrip";

describe("SleepNightsStrip (#1854)", () => {
  it("draws one bar per logged night with a text alternative of every gap", () => {
    const html = renderToStaticMarkup(
      <SleepNightsStrip balance={{ perNight: [{ day: "2026-12-03", diffHours: -1 }, { day: "2026-12-05", diffHours: 0.5 }] }} />,
    );
    expect(html.match(/<rect/g)).toHaveLength(2);
    expect(html).toContain('role="img"');
    expect(html).toContain("−1 h");
    expect(html).toContain("+0,5 h");
    expect(html).toContain("zapisana noc");
  });

  it("renders nothing without nights", () => {
    expect(renderToStaticMarkup(<SleepNightsStrip balance={{ perNight: [] }} />)).toBe("");
  });
});
