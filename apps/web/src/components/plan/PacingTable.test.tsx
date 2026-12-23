import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PacingTable } from "./RacesView";

describe("PacingTable", () => {
  it("przewijana tabela jest regionem z fokusem i nazwą (klawiatura, czytnik ekranu)", () => {
    const html = renderToStaticMarkup(<PacingTable distanceKm={21.0975} targetS={6600} hrmax={null} />);
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-label="Plan tempa"');
  });

  it("liczy z czasu docelowego biegacza: czas planu i meta to ten sam czas", () => {
    const html = renderToStaticMarkup(<PacingTable distanceKm={10} targetS={3000} hrmax={null} />);
    expect(html).toContain("Czas planu: 50:00 (5:00/km).");
    expect(html).not.toMatch(/prognoz/i);
    expect(html.match(/>50:00</g)).toHaveLength(1);
  });
});
