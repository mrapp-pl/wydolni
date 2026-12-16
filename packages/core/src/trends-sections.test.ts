import { describe, expect, it } from "vitest";
import { DEFAULT_OPEN_SECTIONS, parseOpenSections, toggleOpenSection, TRENDS_SECTIONS } from "./trends-sections";

describe("Trends sections, open state (#2169)", () => {
  it("defaults to the week notes only", () => {
    expect(DEFAULT_OPEN_SECTIONS).toEqual(["week"]);
    expect(parseOpenSections(null)).toEqual(["week"]);
  });

  it("reads a saved choice, keeps screen order and always includes the week", () => {
    expect(parseOpenSections(JSON.stringify(["charts", "sleep"]))).toEqual(["week", "sleep", "charts"]);
  });

  it("falls back to the default on broken or foreign data", () => {
    expect(parseOpenSections("{not json")).toEqual(["week"]);
    expect(parseOpenSections(JSON.stringify({ sleep: true }))).toEqual(["week"]);
    expect(parseOpenSections(JSON.stringify(["sleep", "unknown", 3]))).toEqual(["week", "sleep"]);
  });

  it("toggles a section and never closes the week", () => {
    expect(toggleOpenSection(["week"], "load")).toEqual(["week", "load"]);
    expect(toggleOpenSection(["week", "load"], "load")).toEqual(["week"]);
    expect(toggleOpenSection(["week", "sleep"], "week")).toEqual(["week", "sleep"]);
  });

  it("lists the sections in the §5.5 order", () => {
    expect(TRENDS_SECTIONS).toEqual(["week", "load", "weight", "sleep", "patterns", "charts"]);
  });
});
