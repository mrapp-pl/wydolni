import { describe, expect, it } from "vitest";
import { planText } from "@/lib/plan-text";
import { t } from "@wydolni/ui-tokens/i18n";
import { readCityPages } from "@/lib/city-catalog-files";
import { GLOSSARY } from "@wydolni/core/glossary";
import { PLAN_PAGES, PUBLISHED_PLAN_SLUGS } from "@wydolni/core/plan-page";
import { raceDistanceLabel } from "@wydolni/core/race-catalog";
import { readRaceCatalog } from "@/lib/race-catalog-files";
import type { MessageKey } from "@wydolni/ui-tokens/i18n";
import { asciiFold, calcOgLines, cityOgLines, glossaryOgLines, planOgLines, raceOgLines, stripMarkup, truncateWords } from "./og-text";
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
    for (const city of readCityPages()) {
      const { headline, sub } = cityOgLines(city.name, city.places.length);
      expect(headline.length, city.slug).toBeGreaterThan(0);
      expect(`${headline}${sub}`).toMatch(/^[\x20-\x7e]+$/);
    }
  });
  it("plural forms follow the Polish rules for 1, 2, 5, 12, 14, 22 and 112", () => {
    const places: Record<number, string> = { 1: "miejsce", 2: "miejsca", 5: "miejsc", 12: "miejsc", 14: "miejsc", 22: "miejsca", 112: "miejsc" };
    const weeks: Record<number, string> = { 1: "tydzien", 2: "tygodnie", 5: "tygodni", 12: "tygodni", 14: "tygodni", 22: "tygodnie", 112: "tygodni" };
    for (const n of [1, 2, 5, 12, 14, 22, 112]) {
      expect(cityOgLines("Lodz", n).sub).toMatch(new RegExp(`^${n} ${places[n]} `));
      expect(planOgLines("Plan", "5 km", n).sub).toBe(`5 km - ${n} ${weeks[n]}`);
    }
  });
  it("plan lines: Polish plural of 'week', ASCII-only for every published plan", () => {
    expect(planOgLines("Plan", "5 km", 1).sub).toBe("5 km - 1 tydzien");
    expect(planOgLines("Plan", "5 km", 3).sub).toBe("5 km - 3 tygodnie");
    expect(planOgLines("Plan", "5 km", 12).sub).toBe("5 km - 12 tygodni");
    for (const spec of PLAN_PAGES.filter((p) => PUBLISHED_PLAN_SLUGS.includes(p.slug))) {
      const { headline, sub } = planOgLines(planText(spec.slug, "h1"), planText(spec.slug, "distanceName"), spec.weeks);
      expect(headline.length, spec.slug).toBeGreaterThan(0);
      expect(sub).toContain(String(spec.weeks));
      expect(`${headline}${sub}`).toMatch(/^[\x20-\x7e]+$/);
    }
  });

  it("strips simple markup and keeps only the first sentence of a definition", () => {
    expect(stripMarkup("To jest **tempo** i [link](https://x.pl) <b>tak</b>.")).toBe("To jest tempo i link tak.");
    expect(glossaryOgLines("Tempo", "Pierwsze zdanie. Drugie zdanie.").sub).toBe("Pierwsze zdanie.");
  });

  it("glossary lines: non-empty, ASCII-only, length-capped for every term", () => {
    for (const g of GLOSSARY) {
      const { headline, sub } = glossaryOgLines(g.term, g.definition);
      expect(headline.length, g.term).toBeGreaterThan(0);
      expect(sub.length, g.term).toBeGreaterThan(0);
      expect(headline.length).toBeLessThanOrEqual(28);
      expect(sub.length).toBeLessThanOrEqual(110);
      expect(`${headline}${sub}`, g.term).toMatch(/^[\x20-\x7e]+$/);
    }
  });

  it("race lines: name, city, digits-only date and distances; ASCII-only for every catalogue entry", () => {
    expect(raceOgLines("Półmaraton Łódź", "Łódź", "2027-04-18", ["półmaraton", "10 km"])).toEqual({
      headline: "Polmaraton Lodz",
      sub: "Lodz - 18.04.2027 - polmaraton, 10 km",
    });
    expect(raceOgLines("Bieg", "Gdańsk", "bad", ["5 km"]).sub).toBe("Gdansk - 5 km");
    for (const r of readRaceCatalog()) {
      const { headline, sub } = raceOgLines(r.name, r.city, r.date, r.distancesKm.map(raceDistanceLabel));
      expect(headline.length, r.id).toBeGreaterThan(0);
      expect(headline.length).toBeLessThanOrEqual(40);
      expect(sub.length).toBeLessThanOrEqual(90);
      expect(`${headline}${sub}`, r.id).toMatch(/^[\x20-\x7e]+$/);
    }
  });
});
