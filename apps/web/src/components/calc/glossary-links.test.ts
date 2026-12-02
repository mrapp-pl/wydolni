import { describe, expect, it } from "vitest";
import { GLOSSARY } from "@wydolni/core/glossary";
import { CALCULATORS } from "./registry";

const TOOLS = ["/narzedzia/tabliczka-tempa", "/narzedzia/marszobieg", "/narzedzia/czasy-odcinkow", "/narzedzia/trening-grupowy", "/narzedzia/karta-startu", "/narzedzia/torba-startowa", "/tabela-przeliczen-wynikow", "/katalog", "/tempo"];

describe("słownik: linki wewnętrzne", () => {
  it("każdy link prowadzi do istniejącego kalkulatora lub narzędzia", () => {
    const valid = new Set([...CALCULATORS.map((c) => `/kalkulatory/${c.slug}`), ...TOOLS]);
    for (const g of GLOSSARY) expect(valid.has(g.href), `${g.term} → ${g.href}`).toBe(true);
  });
});
