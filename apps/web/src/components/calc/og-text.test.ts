import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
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
});
