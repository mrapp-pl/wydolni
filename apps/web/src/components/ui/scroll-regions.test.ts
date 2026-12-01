import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Przewijana w poziomie tabela musi mieć fokus i nazwę (ScrollRegion), inaczej klawiatura jej nie przewinie.
describe("przewijane tabele", () => {
  it.each(["components/journal/ActivityDetail.tsx", "app/(public)/tabela-tempa/[dystans]/page.tsx"])("%s używa ScrollRegion", (file) => {
    const src = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    expect(src).toContain("<ScrollRegion");
    expect(src).not.toMatch(/<div className="[^"]*overflow-x-auto[^"]*">\s*<table/);
  });
});
