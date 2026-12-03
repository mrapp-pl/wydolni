import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";
import { CodeBlock } from "./CodeBlock";

describe("CodeBlock", () => {
  it("is a focusable, named region that scrolls sideways", () => {
    const html = renderToStaticMarkup(<CodeBlock label="Embed code">{"<iframe />"}</CodeBlock>);
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-label="Embed code"');
    expect(html).toContain("overflow-x-auto");
    expect(html).toContain("&lt;iframe /&gt;");
  });

  it("adds the caller's classes", () => {
    expect(renderToStaticMarkup(<CodeBlock label="x" className="border">y</CodeBlock>)).toContain("overflow-x-auto rounded-control p-3 text-sm text-ink border");
  });
});

// A scrollable <pre> without focus cannot be scrolled with the keyboard (axe: scrollable-region-focusable).
describe("scrollable code blocks", () => {
  it("no page or component renders a bare <pre>", () => {
    const bare = sources(new URL("../..", import.meta.url).pathname)
      .filter((f) => !f.endsWith("CodeBlock.tsx") && !/\.test\./.test(f))
      .filter((f) => /<pre[\s>]/.test(readFileSync(f, "utf8")));
    expect(bare).toEqual([]);
  });
});
