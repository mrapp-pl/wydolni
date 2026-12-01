import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { t, type MessageKey } from "./index";
import { plLegal } from "./pl-legal";

// Zastrzeżenia zdrowotne § 11: „zmiana brzmienia = zmiana tego dokumentu”. Wiersz tabeli: | `klucz` | gdzie | tekst |
const doc = readFileSync(new URL("../../../../docs/legal/zastrzezenia-zdrowotne.md", import.meta.url), "utf8");
const section = doc.slice(doc.indexOf("## 11."), doc.indexOf("## 12."));
const rows = [...section.matchAll(/^\|\s*`(legal\.[a-z_.]+)`\s*\|[^|]*\|\s*(.+?)\s*\|\s*$/gm)].map((m) => [m[1] as string, m[2] as string]);

describe("teksty zastrzeżeń zdrowotnych = brzmienie z dokumentu", () => {
  it("dokument ma tabelę kluczy", () => {
    expect(rows.length).toBe(8);
  });

  it.each(rows)("%s", (key, text) => {
    expect(t(key as MessageKey)).toBe(text);
  });

  it("treści zgód art. 9 mówią o wycofaniu i podstawie prawnej", () => {
    for (const purpose of ["health_data", "nutrition_data"] as const) {
      expect(plLegal.consents[purpose].text).toContain("art. 9 ust. 2 lit. a RODO");
      expect(plLegal.consents[purpose].text).toContain("wycofać");
    }
  });
});
