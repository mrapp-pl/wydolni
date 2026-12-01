import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SkipLink } from "./SkipLink";

describe("SkipLink", () => {
  it("prowadzi do main#tresc i ma polski tekst", () => {
    const html = renderToStaticMarkup(<SkipLink />);
    expect(html).toContain('href="#tresc"');
    expect(html).toContain("Przejdź do treści");
  });
});
