// #860, #894: długie teksty kalkulatorów i poradniki są tylko-serwerowe — słownik klienta `pl` ich nie zawiera.
import { describe, expect, it } from "vitest";
import { pl } from "./pl";
import { tc } from "./content";

describe("słownik klienta a teksty serwerowe", () => {
  it("słownik klienta nie zawiera opisów metody, zastrzeżeń ani FAQ kalkulatorów", () => {
    const calc = pl.calc as unknown as { calculators: Record<string, Record<string, unknown>>; faq: Record<string, unknown> };
    for (const entry of Object.values(calc.calculators)) {
      expect(entry).not.toHaveProperty("method");
      expect(entry).not.toHaveProperty("caveats");
    }
    expect(Object.keys(calc.faq)).toEqual(["title"]);
  });

  it("słownik klienta nie zawiera poradników ani planów (poza tekstami narzędzia .ics używanego w kliencie)", () => {
    expect(pl).not.toHaveProperty("guides");
    expect(Object.keys(pl.plans)).toEqual(["zero5k"]);
    expect(Object.keys(pl.plans.zero5k)).toEqual(["ics"]);
  });

  it("tc() podstawia wstawki {nazwa}", () => {
    expect(tc("guides.hub.title", { x: 1 })).toBe(tc("guides.hub.title"));
  });

  it("tc() zwraca teksty serwerowe, a dla brakującego klucza sam klucz", () => {
    expect(tc("calc.calculators.tenPace.method").length).toBeGreaterThan(20);
    expect(tc("calc.faq.tenPace.q1")).toMatch(/\?$/);
    expect(tc("calc.faq.nieMa.q1" as never)).toBe("calc.faq.nieMa.q1");
  });
});
