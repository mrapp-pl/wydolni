import { describe, expect, it } from "vitest";
import { compareGlossaryTerms, GLOSSARY, glossarySlug } from "./glossary";

describe("glossary", () => {
  it("ma co najmniej 20 haseł", () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(20);
  });

  it("hasła są unikalne (także jako kotwice) i alfabetyczne po polsku", () => {
    const slugs = GLOSSARY.map((g) => glossarySlug(g.term));
    expect(new Set(slugs).size).toBe(slugs.length);
    const sorted = [...GLOSSARY].sort((a, b) => compareGlossaryTerms(a.term, b.term));
    expect(GLOSSARY.map((g) => g.term)).toEqual(sorted.map((g) => g.term));
  });

  it("każde hasło ma definicję i wewnętrzny link", () => {
    for (const g of GLOSSARY) {
      expect(g.definition.length).toBeGreaterThan(20);
      expect(g.href.startsWith("/")).toBe(true);
      expect(g.linkLabel).not.toBe("");
    }
  });

  it("ma hasła biegów górskich z linkiem do kalkulatora trail", () => {
    const trail = ["D+ (przewyższenie)", "Km-effort", "Limit czasowy (cut-off)", "Prędkość pionowa (VAM)", "Ultramaraton"];
    for (const term of trail) {
      const entry = GLOSSARY.find((g) => g.term === term);
      expect(entry, term).toBeDefined();
      expect(entry!.href).toMatch(/^\/kalkulatory\/(km-effort-trail|predkosc-pionowa)$/);
    }
  });

  it("ma hasła Naismitha i punktu odżywczego z linkiem do właściwego kalkulatora", () => {
    expect(GLOSSARY.find((g) => g.term === "Reguła Naismitha")?.href).toBe("/kalkulatory/czas-marszu-naismith");
    expect(GLOSSARY.find((g) => g.term === "Punkt odżywczy (bufet)")?.href).toBe("/kalkulatory/miedzyczasy-trail");
  });

  it("ma popularne pojęcia biegowe (fartlek, DNF, parkrun, split…) i co najmniej 50 haseł", () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(50);
    const terms = GLOSSARY.map((g) => g.term);
    for (const t of ["Fartlek", "DNF", "DNS", "Parkrun", "Pacemaker", "Półmaraton", "Trail", "Zbieg", "Schłodzenie"]) {
      expect(terms, t).toContain(t);
    }
  });

  it("ma hasła pod frazy: GAP, ściana maratońska, time trial, sub-4, strefa tempa", () => {
    const terms = GLOSSARY.map((g) => g.term);
    for (const t of ["GAP (tempo skorygowane o nachylenie)", "Ściana maratońska", "Time trial (próba czasowa)", "Sub-4 (cel poniżej czasu)", "Strefa tempa", "Tempo docelowe (goal pace)"]) {
      expect(terms, t).toContain(t);
    }
  });

  it("porządek uwzględnia polskie znaki", () => {
    expect(compareGlossaryTerms("ładowanie", "maraton")).toBeLessThan(0);
    expect(compareGlossaryTerms("łyk", "lot")).toBeGreaterThan(0);
    expect(compareGlossaryTerms("ząb", "zab")).toBeGreaterThan(0);
  });

  it("slug usuwa polskie znaki", () => {
    expect(glossarySlug("Ładowanie węglowodanów")).toBe("ladowanie-weglowodanow");
    expect(glossarySlug("Pace (tempo)")).toBe("pace-tempo");
  });

  it("has race-logistics entries (bib, drop bag, course record, pacer) linking to existing tools", () => {
    const expected: Record<string, string> = {
      "Numer startowy": "/narzedzia/karta-startu",
      "Depozyt (przechowalnia)": "/narzedzia/torba-startowa",
      "Rekord trasy": "/kalkulatory/ile-do-zyciowki",
      Pacer: "/narzedzia/tabliczka-tempa",
    };
    for (const [term, href] of Object.entries(expected)) {
      expect(GLOSSARY.find((g) => g.term === term)?.href, term).toBe(href);
    }
    expect(GLOSSARY.find((g) => g.term === "Pacer")?.definition).toContain("Pacemaker");
  });
});
