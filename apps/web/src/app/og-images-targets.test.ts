import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const app = resolve(__dirname, "(public)");

describe("per-page Open Graph images", () => {
  it.each([
    ["tempo/[slug]", "raceTargetBySlug"],
    ["tabela-tempa/[dystans]", "paceTableBySlug"],
    ["kalkulatory/[slug]", "calcBySlug"],
    ["bieganie/[miasto]", "getCityPage"],
  ])("%s has an opengraph-image that looks the slug up in core and has a generic fallback", (dir, lookup) => {
    expect(readdirSync(resolve(app, dir))).toContain("opengraph-image.tsx");
    const src = readFileSync(resolve(app, dir, "opengraph-image.tsx"), "utf8");
    expect(src).toContain(lookup);
    expect(src).toContain('"Wydolni"'); // unknown slug → generic headline, no crash
    expect(src).not.toMatch(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/); // next/og built-in font has no Polish glyphs
  });

  it.each(["tempo/[slug]", "tabela-tempa/[dystans]", "kalkulatory/[slug]", "bieganie/[miasto]"])("%s page does not override the file-based image with the generic one", (dir) => {
    const src = readFileSync(resolve(app, dir, "page.tsx"), "utf8");
    expect(src).not.toContain("OG_IMAGE");
  });
  it.each(["tempo/[slug]", "tabela-tempa/[dystans]", "kalkulatory/[slug]"])("%s page does not override the file-based image with the generic one", (dir) => {
    const src = readFileSync(resolve(app, dir, "page.tsx"), "utf8");
    expect(src).not.toContain("OG_IMAGE");
  });
});
