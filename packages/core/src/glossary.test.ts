import { describe, expect, it } from "vitest";
import { compareGlossaryTerms, findTerms, GLOSSARY, GLOSSARY_META_MAX, GLOSSARY_RELATED, glossaryBySlug, glossaryMetaDescription, glossaryNeighbours, glossaryRelated, glossarySlug } from "./glossary";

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
    const trail = ["D+ (przewyższenie)", "Km-effort", "Limit czasowy (cut-off)", "Prędkość pionowa (VAM)"];
    for (const term of trail) {
      const entry = GLOSSARY.find((g) => g.term === term);
      expect(entry, term).toBeDefined();
      expect(entry!.href).toMatch(/^\/kalkulatory\/(km-effort-trail|predkosc-pionowa)$/);
    }
  });

  it("Ultramaraton links to the ultra pace tables", () => {
    expect(GLOSSARY.find((g) => g.term === "Ultramaraton")?.href).toBe("/tabela-tempa/50-km");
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

  it("has relay, GPS, handicap, charity and timing entries", () => {
    const terms = GLOSSARY.map((g) => g.term);
    for (const t of ["Strefa zmian", "Pomiar GPS", "Start handicapowy", "Bieg charytatywny", "Chronometraż"]) {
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

  it("has long-tail entries: virtual race, shoe drop, relay, race pace, each with a target page", () => {
    const want: Record<string, string> = {
      "Bieg wirtualny": "/kalkulatory/tempo-czas-dystans",
      "Drop buta": "/poradniki/jak-wybrac-buty-biegowe",
      Sztafeta: "/narzedzia/sztafeta",
      "Tempo wyścigowe": "/tempo",
    };
    for (const [term, href] of Object.entries(want)) expect(GLOSSARY.find((g) => g.term === term)?.href, term).toBe(href);
    const text = GLOSSARY.filter((g) => term(g, want)).map((g) => g.definition).join(" ");
    expect(text).not.toMatch(/lecz|zdrow|zaleca|powinien/i);
  });
});

const term = (g: { term: string }, want: Record<string, string>) => g.term in want;

describe("gear and race-day entries (#715)", () => {
  it("has the eight new terms with existing-page targets and no medical wording", () => {
    const terms = ["Amortyzacja buta", "Buty z płytą węglową", "Kolce lekkoatletyczne", "Opłata startowa", "Pas biegowy", "Przebieg buta", "Wolontariusz na zawodach", "Zegarek biegowy"];
    for (const t of terms) {
      const g = GLOSSARY.find((x) => x.term === t);
      expect(g, t).toBeDefined();
      expect(g!.aliases?.length, t).toBeGreaterThan(0);
      expect(g!.definition, t).not.toMatch(/kontuzj|leczen|lek[ai]\b|pronacj|dieta|suplement|choro|ból/i);
    }
  });
});

describe("glossary term pages", () => {
  it("every slug resolves back to its term and unknown slugs do not", () => {
    for (const g of GLOSSARY) expect(glossaryBySlug(glossarySlug(g.term))).toBe(g);
    expect(glossaryBySlug("nie-ma-takiego-hasla")).toBeUndefined();
  });

  it("slugs are non-empty, URL-safe and unique", () => {
    const slugs = GLOSSARY.map((g) => glossarySlug(g.term));
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("meta description is 50-160 chars, starts with the term and is not cut mid-word", () => {
    for (const g of GLOSSARY) {
      const d = glossaryMetaDescription(g);
      expect(d.length, g.term).toBeGreaterThanOrEqual(50);
      expect(d.length, g.term).toBeLessThanOrEqual(GLOSSARY_META_MAX);
      expect(d.startsWith(`${g.term}: `)).toBe(true);
      if (d.endsWith("…")) expect(`${g.term}: ${g.definition}`.startsWith(d.slice(0, -1))).toBe(true);
    }
  });

  it("short definitions are kept whole", () => {
    const short = GLOSSARY.find((g) => `${g.term}: ${g.definition}`.length <= GLOSSARY_META_MAX)!;
    expect(glossaryMetaDescription(short)).toBe(`${short.term}: ${short.definition}`);
  });

  it("neighbours: none before the first and after the last", () => {
    expect(glossaryNeighbours(GLOSSARY[0]!).prev).toBeNull();
    expect(glossaryNeighbours(GLOSSARY[0]!).next).toBe(GLOSSARY[1]);
    expect(glossaryNeighbours(GLOSSARY.at(-1)!).next).toBeNull();
    expect(glossaryNeighbours(GLOSSARY.at(-1)!).prev).toBe(GLOSSARY.at(-2));
  });
});

describe("findTerms", () => {
  it("finds the personal-best term by English aliases", () => {
    for (const q of ["pb", "PB", "personal best", "PR"]) {
      expect(findTerms(GLOSSARY, q).map((g) => g.term), q).toContain("PB / rekord życiowy");
    }
  });

  it("finds loanwords through aliases and ignores diacritics and case", () => {
    expect(findTerms(GLOSSARY, "bonk").map((g) => g.term)).toEqual(["Ściana maratońska"]);
    expect(findTerms(GLOSSARY, "SCIANA").map((g) => g.term)).toContain("Ściana maratońska");
    expect(findTerms(GLOSSARY, "taper").map((g) => g.term)).toContain("Taper");
  });

  it("puts prefix matches before substring matches and keeps the glossary order otherwise", () => {
    const r = findTerms(GLOSSARY, "maraton").map((g) => g.term);
    expect(r.indexOf("Maraton")).toBeLessThan(r.indexOf("Tempo maratońskie"));
  });

  it("returns the whole glossary for an empty query and nothing for an unknown one", () => {
    expect(findTerms(GLOSSARY, "  ")).toHaveLength(GLOSSARY.length);
    expect(findTerms(GLOSSARY, "zzzzqq")).toEqual([]);
  });

  it("keeps aliases unique per term and non-empty", () => {
    for (const g of GLOSSARY) {
      const a = g.aliases ?? [];
      expect(new Set(a.map(glossarySlug)).size, g.term).toBe(a.length);
      for (const x of a) expect(glossarySlug(x), g.term).not.toBe("");
    }
  });
});

describe("race-format and training-volume terms", () => {
  it("has age category, open classification, road run, cross-country, weekly mileage and pace band, each with an alias and a slug", () => {
    for (const [term, slug] of [
      ["Kategoria wiekowa", "kategoria-wiekowa"],
      ["Klasyfikacja open", "klasyfikacja-open"],
      ["Bieg uliczny", "bieg-uliczny"],
      ["Bieg przełajowy", "bieg-przelajowy"],
      ["Kilometraż tygodniowy", "kilometraz-tygodniowy"],
      ["Opaska tempa", "opaska-tempa"],
    ] as const) {
      const entry = GLOSSARY.find((g) => g.term === term);
      expect(entry, term).toBeDefined();
      expect(entry!.aliases?.length, term).toBeGreaterThan(0);
      expect(glossaryBySlug(slug)).toBe(entry);
    }
  });

  it("has cut-off time and even pace entries linking to existing tools", () => {
    expect(GLOSSARY.find((g) => g.term === "Limit czasu na mecie")?.href).toBe("/kalkulatory/limit-czasowy");
    expect(GLOSSARY.find((g) => g.term === "Równe tempo")?.aliases).toContain("even pace");
  });
});

describe("heart-rate and interval terms", () => {
  it("has heart-rate monitor, lactate threshold, heart-rate reserve, drift and rest interval, each with an alias and a slug", () => {
    for (const [term, slug] of [
      ["Pulsometr", "pulsometr"],
      ["Próg mleczanowy", "prog-mleczanowy"],
      ["Rezerwa tętna", "rezerwa-tetna"],
      ["Dryf tętna", "dryf-tetna"],
      ["Przerwa między powtórzeniami", "przerwa-miedzy-powtorzeniami"],
    ] as const) {
      const entry = GLOSSARY.find((g) => g.term === term);
      expect(entry, term).toBeDefined();
      expect(entry!.aliases?.length, term).toBeGreaterThan(0);
      expect(glossaryBySlug(slug)).toBe(entry);
    }
  });
});

describe("glossary related links", () => {
  it("keys are real terms, at least 30 terms have 1-3 internal links, no duplicates and none repeats the main link", () => {
    const terms = new Map(GLOSSARY.map((g) => [g.term, g]));
    const keys = Object.keys(GLOSSARY_RELATED);
    expect(keys.length).toBeGreaterThanOrEqual(30);
    for (const key of keys) {
      const entry = terms.get(key);
      expect(entry, key).toBeDefined();
      const rel = glossaryRelated(entry!);
      expect(rel.length, key).toBeGreaterThanOrEqual(1);
      expect(rel.length, key).toBeLessThanOrEqual(3);
      expect(new Set(rel.map((r) => r.href)).size, key).toBe(rel.length);
      for (const r of rel) {
        expect(r.href.startsWith("/"), r.href).toBe(true);
        expect(r.label, r.href).not.toBe("");
        expect(r.href, key).not.toBe(entry!.href);
      }
    }
  });

  it("returns an empty list for a term without related links", () => {
    expect(glossaryRelated({ term: "x", definition: "", href: "/", linkLabel: "" })).toEqual([]);
  });

  it("has backyard ultra, finisher medal and finish zone, each with an alias, a slug and no health wording", () => {
    for (const term of ["Backyard ultra", "Medal finishera", "Strefa mety"]) {
      const g = GLOSSARY.find((x) => x.term === term);
      expect(g, term).toBeDefined();
      expect(g?.aliases?.length, term).toBeGreaterThan(0);
      expect(glossarySlug(term), term).toMatch(/^[a-z0-9-]+$/);
      expect(g?.definition, term).not.toMatch(/zdrow|kontuz|leki|dieta|lekarz/i);
    }
  });
});
