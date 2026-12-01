import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ScrollRegion } from "./ScrollRegion";

describe("ScrollRegion", () => {
  it("jest fokusowalnym regionem z nazwą i przewijaniem w poziomie", () => {
    const html = renderToStaticMarkup(<ScrollRegion label="Tabela stref"><table /></ScrollRegion>);
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-label="Tabela stref"');
    expect(html).toContain("overflow-x-auto");
  });

  it("dokłada klasy wywołującego", () => {
    expect(renderToStaticMarkup(<ScrollRegion label="x" className="px-4">y</ScrollRegion>)).toContain("overflow-x-auto px-4");
  });
});
