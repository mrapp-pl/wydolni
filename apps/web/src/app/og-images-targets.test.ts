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
    ["starty/[slug]", "raceById"],
    ["slownik/[slug]", "glossaryBySlug"],
    ["plany/[slug]", "getPlanPage"],
  ])("%s has an opengraph-image that looks the slug up in core and has a generic fallback", (dir, lookup) => {
    expect(readdirSync(resolve(app, dir))).toContain("opengraph-image.tsx");
    const src = readFileSync(resolve(app, dir, "opengraph-image.tsx"), "utf8");
    expect(src).toContain(lookup);
    expect(src).toContain('"Wydolni"'); // unknown slug → generic headline, no crash
    expect(src).not.toMatch(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/); // next/og built-in font has no Polish glyphs
  });

  it.each(["tempo/[slug]", "tabela-tempa/[dystans]", "kalkulatory/[slug]", "bieganie/[miasto]", "starty/[slug]", "slownik/[slug]", "plany/[slug]"])("%s page does not override the file-based image with the generic one", (dir) => {
    const src = readFileSync(resolve(app, dir, "page.tsx"), "utf8");
    expect(src).not.toContain("OG_IMAGE");
  });
});

describe("per-guide Open Graph images", () => {
  const dir = resolve(app, "poradniki");
  const guides = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);

  it("covers every guide folder", () => {
    expect(guides.length).toBeGreaterThanOrEqual(50);
  });

  it.each(guides)("%s has an opengraph-image from its own title and does not override it with the generic image", (guide) => {
    expect(readdirSync(resolve(dir, guide))).toContain("opengraph-image.tsx");
    expect(readFileSync(resolve(dir, guide, "opengraph-image.tsx"), "utf8")).toContain("guideOgImage(String(metadata.title))");
    expect(readFileSync(resolve(dir, guide, "page.tsx"), "utf8")).not.toContain("OG_IMAGE");
  });
});

describe("tool, plan and calculator pages with their own Open Graph image", () => {
  const dirs = [
    ...readdirSync(resolve(app, "narzedzia"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => `narzedzia/${e.name}`),
    "plany/od-zera-do-5-km",
    "plany/powrot-po-przerwie",
    "plany/marszobieg-z-wozkiem",
    "kalkulatory/trail",
    "kalkulatory/wyzwanie-4-tygodnie",
  ];

  it("covers every tool folder plus the listed plan and calculator pages", () => {
    expect(dirs.length).toBeGreaterThanOrEqual(28);
  });

  it.each(dirs)("%s has an opengraph-image from its own title and the page does not add the generic image", (dir) => {
    expect(readdirSync(resolve(app, dir))).toContain("opengraph-image.tsx");
    expect(readFileSync(resolve(app, dir, "opengraph-image.tsx"), "utf8")).toContain("toolOgImage(String(");
    expect(readFileSync(resolve(app, dir, "page.tsx"), "utf8")).not.toContain("OG_IMAGE");
  });
});
