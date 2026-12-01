import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Strażnik XSS: każde `dangerouslySetInnerHTML` w kodzie web musi brać HTML z znanego, escapowanego źródła.
// Nowe użycie trzeba świadomie dopisać tutaj (i mieć test XSS dla jego źródła).
const SRC = fileURLToPath(new URL("..", import.meta.url));
const ALLOWED = new Set([
  "jsonLdHtml(", // JSON-LD z ucieczką `<` (seo-xss.test.ts)
  "safeJsonLd(", // JSON-LD artykułów
  "renderMarkdown(", // treści bloga (markdown-xss.test.ts)
  "cssVariables()", // stałe tokeny projektu
  "themeInitScript", // stały skrypt motywu
  "html", // dokumenty prawne z repo (LegalDocumentPage, treść od właściciela)
]);

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

describe("dangerouslySetInnerHTML: lista dozwolonych źródeł", () => {
  const uses: { file: string; source: string }[] = [];
  for (const file of walk(SRC)) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/dangerouslySetInnerHTML=\{\{?\s*(?:__html:\s*)?([^}]+?)\s*\}?\}/g)) {
      uses.push({ file: relative(SRC, file), source: m[1]! });
    }
  }

  it("znajduje użycia (test nie jest pusty)", () => {
    expect(uses.length).toBeGreaterThan(5);
  });

  it("każde użycie pochodzi z dozwolonego źródła", () => {
    const bad = uses.filter((u) => ![...ALLOWED].some((a) => u.source === a || u.source.startsWith(a)));
    expect(bad).toEqual([]);
  });
});
