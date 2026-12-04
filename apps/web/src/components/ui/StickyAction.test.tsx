import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StickyAction } from "./StickyAction";

describe("StickyAction", () => {
  it("keeps its button pinned above the bottom navigation on phones and static from wide", () => {
    const html = renderToStaticMarkup(createElement(StickyAction, null, createElement("button", { type: "submit" }, "Go")));
    expect(html).toContain("<button type=\"submit\">Go</button>");
    expect(html).toContain("sticky");
    expect(html).toContain("bottom-[calc(3.5rem+env(safe-area-inset-bottom))]");
    expect(html).toContain("wide:static");
  });
});
