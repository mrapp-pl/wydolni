import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RssLink } from "./RssLink";

describe("RssLink", () => {
  it("prowadzi do kanału RSS i ma duży cel dotyku", () => {
    const html = renderToStaticMarkup(<RssLink />);
    expect(html).toContain('href="/blog/rss.xml"');
    expect(html).toContain("Kanał RSS");
    expect(html).toContain("min-h-10");
    expect(html).toContain("pointer-coarse:min-h-11");
  });
});
