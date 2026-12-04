import { describe, expect, it } from "vitest";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { CALCULATORS } from "./registry";

describe("related calculators", () => {
  const ids = new Set(CALCULATORS.map((c) => c.id));

  it.each(CALCULATORS.map((c) => [c.id, c.related] as const))("%s ma 2–3 poprawne linki", (id, related) => {
    expect(related.length).toBeGreaterThanOrEqual(2);
    expect(related.length).toBeLessThanOrEqual(3);
    expect(related).not.toContain(id);
    expect(new Set(related).size).toBe(related.length);
    for (const r of related) expect(ids.has(r)).toBe(true);
  });

  it("the result prediction page links to the two-effort exponent calculator (cross-check)", () => {
    expect(CALCULATORS.find((c) => c.id === "predict")?.related).toContain("personalExponent");
  });

  it("slugi są unikalne", () => {
    expect(new Set(CALCULATORS.map((c) => c.slug)).size).toBe(CALCULATORS.length);
  });

  it("każdy kalkulator ma co najmniej jeden link przychodzący z innego (brak osieroconych)", () => {
    const linked = new Set(CALCULATORS.flatMap((c) => c.related));
    const orphans = CALCULATORS.filter((c) => !linked.has(c.id)).map((c) => c.id);
    expect(orphans).toEqual([]);
  });

  it("kalkulatory górskie linkują do siebie nawzajem", () => {
    const rel = (id: string) => CALCULATORS.find((c) => c.id === id)!.related as readonly string[];
    expect(rel("course")).toEqual(expect.arrayContaining(["slopePace", "kmEffort"]));
    expect(rel("kmEffort")).toContain("verticalSpeed");
    expect(rel("verticalSpeed")).toContain("kmEffort");
    expect(rel("slopePace")).toContain("verticalSpeed");
  });

  it("km-effort i progresja tygodnia pokazują źródła", () => {
    const sources = (id: string) => CALCULATORS.find((c) => c.id === id)!.sources as readonly string[];
    expect(sources("kmEffort")).toContain("kmEffortRule");
    expect(sources("progression")).toContain("nielsen");
  });
});

describe("netTime (#865)", () => {
  it("ma stronę /kalkulatory/czas-netto-brutto", () => {
    expect(CALCULATORS.find((c) => c.id === "netTime")?.slug).toBe("czas-netto-brutto");
  });
});

describe("źródła kalkulatorów", () => {
  it("każde źródło z rejestru ma opis w tekstach", () => {
    for (const c of CALCULATORS) {
      for (const source of c.sources) expect(tc(`calc.sources.${source}`).length).toBeGreaterThan(20);
    }
  });

  it("taper i tempo w upale pokazują źródła (wzory ze źródłem na stronie)", () => {
    const sources = (id: string) => CALCULATORS.find((c) => c.id === id)!.sources as readonly string[];
    expect(sources("taper")).toEqual(expect.arrayContaining(["bosquet", "mujika"]));
    expect(sources("heat")).toEqual(expect.arrayContaining(["heatRule", "sonntag"]));
  });
});
