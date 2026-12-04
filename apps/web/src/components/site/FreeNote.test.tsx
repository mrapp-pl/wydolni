import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FreeNote } from "./FreeNote";

describe("FreeNote", () => {
  it("pokazuje obietnicę: darmowe, bez konta i bez reklam (bez „wkrótce”)", () => {
    const html = renderToStaticMarkup(<FreeNote />);
    expect(html).toContain("darmowe");
    expect(html).toContain("bez konta");
    expect(html).toContain("bez reklam");
    expect(html).not.toMatch(/wkrótce|gwarancj/i);
  });

  it("dosuwa się do nagłówka huba, gdy stoi tuż pod nim (#979)", () => {
    expect(renderToStaticMarkup(<FreeNote />)).toContain("[header+&amp;]:-mt-3");
  });
});
