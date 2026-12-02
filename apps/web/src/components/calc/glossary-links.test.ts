import { describe, expect, it } from "vitest";
import { GLOSSARY } from "@wydolni/core/glossary";
import { CALCULATORS } from "./registry";

const TOOLS = ["/narzedzia/tabliczka-tempa", "/narzedzia/marszobieg", "/narzedzia/czasy-odcinkow", "/narzedzia/trening-grupowy", "/tabela-przeliczen-wynikow", "/katalog", "/tempo", "/starty", "/narzedzia/karta-startu", "/narzedzia/sztafeta", "/poradniki/jak-wybrac-buty-biegowe", "/poradniki/jak-zmierzyc-trase-biegowa", "/poradniki/bieganie-po-zmroku", "/poradniki/jak-czytac-wyniki-zawodow", "/narzedzia/torba-startowa", "/tabela-tempa/50-km", "/narzedzia/tempo-na-trasie", "/narzedzia/grupy-tempa", "/poradniki/dlaczego-zegarek-pokazuje-wiecej-km"];

describe("słownik: linki wewnętrzne", () => {
  it("każdy link prowadzi do istniejącego kalkulatora lub narzędzia", () => {
    const valid = new Set([...CALCULATORS.map((c) => `/kalkulatory/${c.slug}`), ...TOOLS]);
    for (const g of GLOSSARY) expect(valid.has(g.href), `${g.term} → ${g.href}`).toBe(true);
  });
});
