// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calcExample, predictExample } from "@wydolni/core/calc-examples";
import { ResultEmpty } from "./results";

describe("ResultEmpty", () => {
  it("shows the hint alone without an example", () => {
    const html = renderToStaticMarkup(<ResultEmpty text="Wpisz dane" />);
    expect(html).toContain("Wpisz dane");
    expect(html).not.toContain("Przykład");
  });

  it("previews the example result computed by core, not typed by hand", () => {
    const html = renderToStaticMarkup(<ResultEmpty text="Wpisz dane" example={{ id: "predict", value: predictExample() }} />);
    expect(html).toContain("Przykład: 10 km w 50:00");
    expect(html).toContain(calcExample("predict") ?? "missing");
  });
});
