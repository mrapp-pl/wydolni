import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThresholdPaceExplainer } from "./ThresholdPaceExplainer";

describe("sekcja „Tempo progowe”", () => {
  const html = renderToStaticMarkup(<ThresholdPaceExplainer />);

  it("ma H2 z frazą, współczynniki z core i link do słownika", () => {
    expect(html).toContain("<h2");
    expect(html).toContain("Tempo progowe");
    expect(html).toContain("1,05");
    expect(html).toContain("1,08");
    expect(html).toContain('href="/slownik"');
  });

  it("zawiera zastrzeżenie i źródło, bez porad medycznych", () => {
    expect(html).toContain("nie jest poradą medyczną");
    expect(html).toContain("Daniels");
    expect(html).not.toMatch(/diagnoz|lecz|objaw/i);
  });
});
