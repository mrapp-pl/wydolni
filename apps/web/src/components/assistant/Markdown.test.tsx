import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "./Markdown";

describe("Markdown", () => {
  it("tabela w odpowiedzi jest przewijalnym regionem z fokusem i nazwą", () => {
    const html = renderToStaticMarkup(<Markdown text={"| A | B |\n|---|---|\n| 1 | 2 |"} />);
    expect(html).toContain("<table");
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-label="Tabela w odpowiedzi"');
    expect(html).toContain(`<th scope="col"`);
  });
});
