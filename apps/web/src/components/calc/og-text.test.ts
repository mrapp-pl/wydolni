import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { CITY_PAGES } from "@wydolni/core/city-pages";
import { asciiFold, calcOgLines, cityOgLines, truncateWords } from "./og-text";
import { asciiFold, calcOgLines, truncateWords } from "./og-text";
import { CALCULATORS } from "./registry";

describe("og-text", () => {
  it("folds Polish letters to ASCII", () => {
    expect(asciiFold("Półmaraton – żółć, łódź")).toBe("Polmaraton - zolc, lodz");
  });

  it("truncates at a word boundary and leaves short text alone", () => {
    expect(truncateWords("krótki", 20)).toBe("krótki");
    const out = truncateWords("jeden dwa trzy cztery pięć sześć", 16);
    expect(out.length).toBeLessThanOrEqual(16);
    expect(out.endsWith("...")).toBe(true);
    expect(out).toBe("jeden dwa...");
  });

  it("every calculator yields non-empty, ASCII-only, length-capped lines", () => {
    for (const c of CALCULATORS) {
      const { headline, sub } = calcOgLines(t(`calc.calculators.${c.id}.name`), t(`calc.calculators.${c.id}.description`));
      expect(headline.length, c.slug).toBeGreaterThan(0);
      expect(sub.length, c.slug).toBeGreaterThan(0);
      expect(headline.length).toBeLessThanOrEqual(44);
      expect(sub.length).toBeLessThanOrEqual(110);
      expect(`${headline}${sub}`).toMatch(/^[\x20-\x7e]+$/);
    }
  });

  it("city lines: Polish plural of 'place', ASCII-only for every city", () => {
    expect(cityOgLines("Łódź", 1).sub).toMatch(/^1 miejsce /);
    expect(cityOgLines("Łódź", 3).sub).toMatch(/^3 miejsca /);
    expect(cityOgLines("Łódź", 5).sub).toMatch(/^5 miejsc /);
    expect(cityOgLines("Łódź", 12).sub).toMatch(/^12 miejsc /);
    expect(cityOgLines("Łódź", 22).sub).toMatch(/^22 miejsca /);
    for (const city of CITY_PAGES) {
      const { headline, sub } = cityOgLines(city.name, city.places.length);
      expect(headline.length, city.slug).toBeGreaterThan(0);
      expect(`${headline}${sub}`).toMatch(/^[\x20-\x7e]+$/);
    }
  });
});
