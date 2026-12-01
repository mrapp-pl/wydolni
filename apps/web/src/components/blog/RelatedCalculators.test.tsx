import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { postFrontmatterSchema } from "@wydolni/agents/content";
import { DEFAULT_CALCULATOR_SLUGS, RelatedCalculators, resolveCalculators } from "./RelatedCalculators";

describe("RelatedCalculators", () => {
  it("bez pola calculators wpis dostaje domyślne kalkulatory i link do planu pod cel (brak ślepego zaułka)", () => {
    for (const slugs of [undefined, [], ["nie-ma-takiego"]]) {
      const html = renderToStaticMarkup(<RelatedCalculators slugs={slugs} />);
      expect(html).toContain("Co dalej");
      expect(html).toContain('href="/kalkulatory/tempo-czas-dystans"');
      expect(html).toContain('href="/plan-na-cel"');
    }
  });

  it("domyślne slugi istnieją w rejestrze kalkulatorów", () => {
    expect(resolveCalculators(DEFAULT_CALCULATOR_SLUGS)).toHaveLength(DEFAULT_CALCULATOR_SLUGS.length);
  });

  it("linkuje do istniejących kalkulatorów, pomija nieznane i powtórzone, najwyżej 3", () => {
    const calcs = resolveCalculators(["tempo-czas-dystans", "nie-ma-takiego", "tempo-czas-dystans", "prognoza-wyniku", "tempa-treningowe", "taper-przed-startem"]);
    expect(calcs.map((c) => c.slug)).toEqual(["tempo-czas-dystans", "prognoza-wyniku", "tempa-treningowe"]);
    const html = renderToStaticMarkup(<RelatedCalculators slugs={["tempo-czas-dystans", "nie-ma-takiego"]} />);
    expect(html).toContain('href="/kalkulatory/tempo-czas-dystans"');
    expect(html).not.toContain("nie-ma-takiego");
  });

  it("schemat Zod: pole opcjonalne, slugi w formacie, najwyżej 3", () => {
    const base = {
      title: "Jak zacząć biegać", slug: "jak-zaczac", date: "2026-11-01", author: "Wydolni",
      summary: "Krótkie streszczenie wpisu o tym, jak zacząć biegać w spokojny sposób.",
      sources: [{ name: "Źródło", url: "https://example.org", accessed: "2026-11-01" }],
      ai_assisted: false, status: "draft",
    };
    expect(postFrontmatterSchema.safeParse(base).success).toBe(true);
    expect(postFrontmatterSchema.safeParse({ ...base, calculators: ["tempo-czas-dystans"] }).success).toBe(true);
    expect(postFrontmatterSchema.safeParse({ ...base, calculators: ["Złe Znaki"] }).success).toBe(false);
    expect(postFrontmatterSchema.safeParse({ ...base, calculators: ["a", "b", "c", "d"] }).success).toBe(false);
  });
});
