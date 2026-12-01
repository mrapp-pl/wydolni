import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Toc } from "./LegalDocumentPage";

describe("Toc", () => {
  it("gives table-of-contents links a 44 px touch target on touch screens", () => {
    const html = renderToStaticMarkup(<Toc items={[{ id: "a", text: "Wstęp" }]} />);
    expect(html).toContain("pointer-coarse:min-h-11");
    expect(html).toContain('href="#a"');
  });
});
