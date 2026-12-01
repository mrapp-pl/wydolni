import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Zapadka bezpieczeństwa: każde nowe miejsce, które wstrzykuje surowy HTML (`dangerouslySetInnerHTML`) albo przyjmuje
// ruch z internetu (`app/api/**/route.ts`), musi przejść świadomy przegląd — test pada, dopóki nie trafi na listę
// poniżej razem z uzasadnieniem. Lista ma tylko miejsca, które już dziś są oczyszczone lub zabezpieczone.

const SRC = fileURLToPath(new URL("..", import.meta.url));

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}
const files = walk(SRC).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.(ts|tsx)$/.test(f));
const rel = (f: string) => relative(SRC, f).split("\\").join("/");

/** Dozwolone ujścia HTML: plik → dlaczego jest bezpieczny. */
const HTML_SINKS: Record<string, string> = {
  "components/blog/PostBody.tsx": "renderMarkdown: bez surowego HTML, bez obrazów, linki z listy schematów (markdown-xss.test.ts)",
  "components/legal/LegalDocumentPage.tsx": "dokument prawny z repozytorium (docs/legal), nie dane użytkownika",
  "components/blog/ArticleJsonLd.tsx": "safeJsonLd: ucieczka `<` i U+2028/2029",
  "app/layout.tsx": "tokeny CSS i skrypt motywu — stałe z kodu, bez danych wejściowych",
  "app/global-error.tsx": "tokeny CSS i skrypt motywu — stałe z kodu, bez danych wejściowych",
};

describe("ujścia surowego HTML", () => {
  it("dangerouslySetInnerHTML tylko w przejrzanych plikach (JSON-LD przez jsonLdHtml/safeJsonLd)", () => {
    const offenders = files
      .filter((f) => !HTML_SINKS[rel(f)])
      .filter((f) =>
        readFileSync(f, "utf8")
          .split("\n")
          .some((line) => line.includes("dangerouslySetInnerHTML") && !/jsonLdHtml\(|safeJsonLd\(/.test(line)),
      )
      .map(rel);
    expect(offenders).toEqual([]);
  });

  it("lista wyjątków nie zawiera nieistniejących plików", () => {
    const existing = new Set(files.map(rel));
    expect(Object.keys(HTML_SINKS).filter((f) => !existing.has(f))).toEqual([]);
  });
});

// Trasy API są publiczne. Każda musi mieć ogranicznik zapytań albo bramkę dostępu (aiAccess) i nie może czytać
// całego ciała bez limitu bajtów, jeśli przyjmuje dane (POST).
describe("trasy API", () => {
  const routes = files.filter((f) => /app\/api\/.*route\.ts$/.test(f.split("\\").join("/")));

  it("istnieją (test nie przechodzi pusty)", () => {
    expect(routes.length).toBeGreaterThan(0);
  });

  it.each(routes.map((f) => [rel(f), readFileSync(f, "utf8")] as const))("%s ma limit zapytań albo bramkę dostępu", (_name, text) => {
    expect(/createRateLimiter\(|aiAccess\(|handleAiRequest\(|from "@\/lib\/ai\/(request|access)"/.test(text)).toBe(true);
  });

  it.each(routes.map((f) => [rel(f), readFileSync(f, "utf8")] as const))("%s nie wczytuje ciała bez limitu bajtów", (_name, text) => {
    if (!/export async function POST/.test(text)) return;
    if (/from "@\/lib\/ai\/request"/.test(text)) return; // ciało czyta wspólny moduł AI (limit w lib/ai/request.ts)
    expect(text).not.toMatch(/request\.(json|text|arrayBuffer|formData)\(\)/);
    expect(text).toContain("readLimited(");
  });
});
