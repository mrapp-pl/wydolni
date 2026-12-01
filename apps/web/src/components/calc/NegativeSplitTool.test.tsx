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
