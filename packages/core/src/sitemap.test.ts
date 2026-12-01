import { describe, expect, it } from "vitest";
import { blogSitemapEntries, CONTENT_UPDATED_AT, isValidLastModified } from "./sitemap";

describe("blogSitemapEntries", () => {
  it("pusta lista wpisów daje pustą tablicę (bez wpisu zastępczego)", () => {
    expect(blogSitemapEntries([])).toEqual([]);
  });

  it("używa reviewed_at, a gdy go brak — date", () => {
    expect(
      blogSitemapEntries([
        { slug: "a", date: "2026-11-01", reviewed_at: "2026-11-05" },
        { slug: "b", date: "2026-11-02", reviewed_at: null },
      ]),
    ).toEqual([
      { path: "/blog/a", lastModified: "2026-11-05" },
      { path: "/blog/b", lastModified: "2026-11-02" },
    ]);
  });

  it("pomija duplikaty slugów i niepoprawne daty", () => {
    expect(
      blogSitemapEntries([
        { slug: "a", date: "2026-11-01", reviewed_at: null },
        { slug: "a", date: "2026-11-03", reviewed_at: null },
        { slug: "c", date: "wczoraj", reviewed_at: null },
      ]),
    ).toEqual([{ path: "/blog/a", lastModified: "2026-11-01" }]);
  });
});

describe("CONTENT_UPDATED_AT", () => {
  it("ma format YYYY-MM-DD i nie jest z przyszłości", () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(CONTENT_UPDATED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(isValidLastModified(CONTENT_UPDATED_AT, today)).toBe(true);
  });

  it("odrzuca przyszłość, nieistniejące dni i zły format", () => {
    expect(isValidLastModified("2026-12-01", "2026-11-30")).toBe(false);
    expect(isValidLastModified("2026-02-30", "2026-11-30")).toBe(false);
    expect(isValidLastModified("30.11.2026", "2026-11-30")).toBe(false);
    expect(isValidLastModified("2026-11-30", "2026-11-30")).toBe(true);
  });
});
