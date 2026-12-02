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

  it("has race-vocabulary entries: start pack, start wave, race office, chip timing, strides, conversational pace", () => {
    const terms = GLOSSARY.map((g) => g.term);
    for (const t of ["Pakiet startowy", "Fala startowa", "Biuro zawodów", "Pomiar czasu chipem", "Przebieżki", "Tempo rozmowne"]) {
      expect(terms, t).toContain(t);
    }
    expect(GLOSSARY.find((g) => g.term === "Pakiet startowy")?.href).toBe("/narzedzia/karta-startu");
    expect(GLOSSARY.find((g) => g.term === "Biuro zawodów")?.href).toBe("/starty");
  });

  it("new race entries contain no injury, medicine or diet wording", () => {
    const banned = /kontuzj|lek[ai]|leczen|dieta|suplement|choro|ból/i;
    for (const t of ["Pakiet startowy", "Fala startowa", "Biuro zawodów", "Pomiar czasu chipem", "Przebieżki", "Tempo rozmowne"]) {
      expect(GLOSSARY.find((g) => g.term === t)!.definition, t).not.toMatch(banned);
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
});

describe("glossary: relay, virtual run, shoe drop, race pace", () => {
  const terms = ["Bieg wirtualny", "Drop buta", "Sztafeta", "Tempo wyścigowe"];

  it("has the new entries with the expected link targets", () => {
    for (const t of terms) expect(GLOSSARY.find((g) => g.term === t), t).toBeDefined();
    expect(GLOSSARY.find((g) => g.term === "Sztafeta")?.href).toBe("/narzedzia/sztafeta");
    expect(GLOSSARY.find((g) => g.term === "Drop buta")?.href).toBe("/kalkulatory/przebieg-butow");
  });

  it("contains no injury, medicine or diet wording", () => {
    const banned = /kontuzj|lek[ai]|leczen|dieta|suplement|choro|ból/i;
    for (const t of terms) expect(GLOSSARY.find((g) => g.term === t)!.definition, t).not.toMatch(banned);
  });
});
