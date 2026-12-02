import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const PAGES = [
  "(public)/plany/[slug]/page.tsx",
  "(public)/tabela-tempa/tempo-marszu/page.tsx",
  "(public)/tabela-tempa/km-h-na-min-km/page.tsx",
  "(public)/tabela-tempa/czasy-na-400-m/page.tsx",
  "(public)/tabela-tempa/[dystans]/page.tsx",
  "(public)/tabela-przeliczen-wynikow/page.tsx",
  "(public)/poradniki/ile-tygodni-przygotowan/page.tsx",
];

describe("print of table pages", () => {
  it.each(PAGES)("%s wraps its content in .print-content", (page) => {
    expect(readFileSync(join(__dirname, page), "utf8")).toContain('className="print-content ');
  });

  it("globals.css makes .print-content visible in print", () => {
    const css = readFileSync(join(__dirname, "globals.css"), "utf8");
    expect(css).toMatch(/@media print \{[^@]*\.print-content,\s*\.print-content \* \{\s*visibility: visible;/);
  });
});
