import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NotFoundContent } from "./NotFoundContent";

describe("NotFoundContent", () => {
  it("prowadzi do kalkulatorów i katalogu, a nie do ślepej uliczki", () => {
    const html = renderToStaticMarkup(<NotFoundContent />);
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/kalkulatory"');
    expect(html).toContain('href="/katalog"');
    expect(html).toContain('href="/blog"');
    expect(html).toContain('href="/tempo"');
    expect(html).not.toContain('href="/app"');
  });
});
