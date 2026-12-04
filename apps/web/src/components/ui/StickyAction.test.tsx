import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ABOVE_BOTTOM_NAV } from "./layout";
import { StickyAction } from "./StickyAction";

describe("StickyAction", () => {
  it("keeps its button pinned above the bottom navigation on phones and static from wide", () => {
    const html = renderToStaticMarkup(createElement(StickyAction, null, createElement("button", { type: "submit" }, "Go")));
    expect(html).toContain("<button type=\"submit\">Go</button>");
    expect(html).toContain("sticky");
    expect(html).toContain(ABOVE_BOTTOM_NAV);
    expect(html).toContain("data-sticky-action");
    expect(html).toContain("wide:static");
  });
});
