// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BackyardTool } from "./BackyardTool";

describe("backyard tool: default state is rendered without JavaScript", () => {
  it("6.7 km in 50:00 -> pace 7:28/km, 10:00 left, 160.8 km after 24 loops", () => {
    const html = renderToStaticMarkup(<BackyardTool />);
    expect(html).toContain("7:28/km");
    expect(html).toContain("10:00");
    expect(html).toContain("160,8 km");
  });
  it("copy contains no advice words", () => {
    const html = renderToStaticMarkup(<BackyardTool />);
    expect(html).not.toMatch(/powinieneś|zalecamy|odżywi|sen\b/i);
  });
});
