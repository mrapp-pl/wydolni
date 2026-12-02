import { describe, expect, it } from "vitest";
import { GLOSSARY } from "@wydolni/core/glossary";
import { TOOLS as NARZEDZIA } from "@/lib/tools";
import { CALCULATORS } from "./registry";

const OTHER_PAGES = ["/narzedzia/tabliczka-tempa", "/narzedzia/marszobieg", "/narzedzia/czasy-odcinkow", "/narzedzia/trening-grupowy", "/tabela-przeliczen-wynikow", "/katalog", "/tempo", "/starty", "/narzedzia/karta-startu"];

describe("słownik: linki wewnętrzne", () => {
  it("każdy link prowadzi do istniejącego kalkulatora lub narzędzia", () => {
    const valid = new Set([...CALCULATORS.map((c) => `/kalkulatory/${c.slug}`), ...NARZEDZIA.map((n) => `/narzedzia/${n.slug}`), ...OTHER_PAGES]);
    for (const g of GLOSSARY) expect(valid.has(g.href), `${g.term} → ${g.href}`).toBe(true);
  });
});
