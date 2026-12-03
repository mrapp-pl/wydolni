// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NegativeSplitTool } from "./NegativeSplitTool";

describe("negative split: domyślny stan w HTML bez JavaScriptu (#610)", () => {
  it("od razu pokazuje tabelę dla 10 km w 50:00 (2%: 5:06 i 4:54) z opisem przykładu", () => {
    const html = renderToStaticMarkup(<NegativeSplitTool />);
    expect(html).toContain("<table");
    expect(html).toContain("Przykład: 10 km w 50:00");
    expect(html).toContain("5:06");
    expect(html).toContain("4:54");
    expect(html).toContain("50:00");
  });
});

describe("negative split: stała podpowiedź formatu (#592)", () => {
  it("pole czasu ma widoczną podpowiedź powiązaną przez aria-describedby, a placeholder bez instrukcji", () => {
    const html = renderToStaticMarkup(<NegativeSplitTool />);
    expect(html).toContain("Np. 50:00 albo 1:45:00.");
    expect(html).toContain('placeholder="g:mm:ss"');
    expect(html).toMatch(/aria-describedby="[^"]+"/);
  });
});

describe("negative split: wydruk opaski (#687)", () => {
  it("ma blok .pace-band z tytułem tylko do druku, stopką i przyciskiem Drukuj, a pola chowa w druku", () => {
    const html = renderToStaticMarkup(<NegativeSplitTool />);
    expect(html).toContain("pace-band");
    expect(html).toContain("Opaska tempa: 10 km, 50:00");
    expect(html).toContain("Drukuj opaskę");
    expect(html).toContain("print:hidden");
  });
});
