import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ListLink } from "./ListLink";

describe("ListLink", () => {
  it("renders one link with the title and a decorative chevron", () => {
    const html = renderToStaticMarkup(<ListLink href="/kalkulatory/tempo">Tempo</ListLink>);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="/kalkulatory/tempo"');
    expect(html).toContain("Tempo");
    expect(html).toContain("min-h-11");
    expect(html).toContain('aria-hidden="true"');
  });
});
