import { describe, expect, it } from "vitest";

// Przegląd #1086: daty w Article JSON-LD muszą być prawdziwymi datami kalendarzowymi, a dateModified nie może
// poprzedzać datePublished (Google ignoruje albo ostrzega). Test formatu w public-metadata.test.ts sprawdza tylko kształt.
const sources = import.meta.glob<string>("./**/page.tsx", { query: "?raw", import: "default", eager: true });

const articles = Object.entries(sources).filter(
  ([file, src]) => /^\.\/\(public\)\/(poradniki|plany)\/[^/]+\/page\.tsx$/.test(file) && src.includes('"@type": "Article"'),
);

const isRealDate = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === s;
};

describe("daty Article JSON-LD (przegląd #1086)", () => {
  it("znajduje artykuły", () => {
    expect(articles.length).toBeGreaterThanOrEqual(10);
  });

  for (const [file, src] of articles) {
    it(`${file} — PUBLISHED i MODIFIED to prawdziwe daty, MODIFIED ≥ PUBLISHED, nie z przyszłości`, () => {
      const pub = /export const PUBLISHED = "([^"]+)"/.exec(src)?.[1];
      const mod = /export const MODIFIED = "([^"]+)"/.exec(src)?.[1];
      expect(pub, "brak PUBLISHED").toBeDefined();
      expect(mod, "brak MODIFIED").toBeDefined();
      expect(isRealDate(pub!), `PUBLISHED ${pub}`).toBe(true);
      expect(isRealDate(mod!), `MODIFIED ${mod}`).toBe(true);
      expect(mod! >= pub!, "dateModified przed datePublished").toBe(true);
      const tomorrow = new Date(Date.now() + 36 * 3600 * 1000).toISOString().slice(0, 10);
      expect(mod! <= tomorrow, "data z przyszłości").toBe(true);
    });

    it(`${file} — publishedTime w OG i datePublished w JSON-LD używają tej samej stałej`, () => {
      expect(src).toMatch(/publishedTime:\s*PUBLISHED/);
      expect(src).toMatch(/datePublished:\s*PUBLISHED/);
      expect(src).not.toMatch(/datePublished:\s*"/);
      expect(src).not.toMatch(/dateModified:\s*"/);
    });
  }
});
