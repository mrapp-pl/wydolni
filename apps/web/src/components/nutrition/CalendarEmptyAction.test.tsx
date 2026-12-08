import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CalendarEmptyAction } from "./CalendarEmptyAction";

describe("CalendarEmptyAction", () => {
  it("shows exactly one link to the nutrition day when nothing is logged", () => {
    const html = renderToStaticMarkup(<CalendarEmptyAction empty />);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="/app/zywienie"');
    expect(html).toContain("Dodaj posiłek na dziś");
  });

  it("renders nothing once something is logged", () => {
    expect(renderToStaticMarkup(<CalendarEmptyAction empty={false} />)).toBe("");
  });
});
