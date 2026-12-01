import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArrowButton } from "./ArrowButton";

describe("ArrowButton", () => {
  it("ma nazwę dostępną i szerokość min. 44 px na ekranie dotykowym", () => {
    const html = renderToStaticMarkup(<ArrowButton aria-label="Poprzedni tydzień">‹</ArrowButton>);
    expect(html).toContain('aria-label="Poprzedni tydzień"');
    expect(html).toContain("pointer-coarse:min-w-11");
  });
});
