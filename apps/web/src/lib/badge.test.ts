import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { badgeSnippet, BADGE_FILES } from "./badge";

describe("badgeSnippet", () => {
  it("buduje link z obrazkiem i obcina końcowy ukośnik", () => {
    expect(badgeSnippet("https://www.wydolni.pl/", "light", "Zrobione z Wydolni")).toBe(
      '<a href="https://www.wydolni.pl/"><img src="https://www.wydolni.pl/odznaka-wydolni.svg" width="220" height="56" alt="Zrobione z Wydolni"></a>',
    );
  });
  it("wariant ciemny wskazuje drugi plik", () => {
    expect(badgeSnippet("https://x.pl", "dark", "a")).toContain("/odznaka-wydolni-ciemna.svg");
  });
  it("escapuje znaki specjalne w atrybutach", () => {
    expect(badgeSnippet("https://x.pl", "light", 'a"<b>&')).toContain('alt="a&quot;&lt;b&gt;&amp;"');
  });
});

describe("pliki odznak", () => {
  for (const file of Object.values(BADGE_FILES)) {
    it(`${file}: SVG z tytułem, bez skryptów i zewnętrznych odwołań`, () => {
      const svg = readFileSync(join(__dirname, "..", "..", "public", file), "utf8");
      expect(svg).toMatch(/<title[^>]*>Zrobione z Wydolni/);
      expect(svg).not.toMatch(/<script|onload=|href=|<image|url\(http|@import/i);
    });
  }
});
