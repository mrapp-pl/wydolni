import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TOOL_SPACE, ToolSpace } from "./ToolSpace";

describe("ToolSpace", () => {
  it("rezerwuje wysokość i jest ukryty przed czytnikiem ekranu", () => {
    const html = renderToStaticMarkup(<ToolSpace size="groupSession" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(TOOL_SPACE.groupSession);
  });

  it("każdy rozmiar ma wysokość dla telefonu i dla sm+", () => {
    for (const cls of Object.values(TOOL_SPACE)) expect(cls).toMatch(/^min-h-\[\d+px\] sm:min-h-\[\d+px\]$/);
  });

  it("leaves no empty gap without JavaScript", () => {
    expect(renderToStaticMarkup(<ToolSpace size="resolution" />)).toContain("noscript:hidden");
  });
});
