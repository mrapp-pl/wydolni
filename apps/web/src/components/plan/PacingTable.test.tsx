import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PacingTable } from "./RacesView";

describe("PacingTable", () => {
  it("przewijana tabela jest regionem z fokusem i nazwą (klawiatura, czytnik ekranu)", () => {
    const html = renderToStaticMarkup(<PacingTable distanceKm={21.0975} range={{ fast: 6300, slow: 6900 }} hrmax={null} />);
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-label="Plan tempa"');
  });
});
