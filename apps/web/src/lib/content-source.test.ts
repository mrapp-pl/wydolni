import { existsSync, readdirSync, readFileSync } from "node:fs";
import { PLAN_VARIANT_BASE } from "@wydolni/core/plan-variant-slugs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PACE_TABLE_DISTANCES } from "@wydolni/core/pace-table";
import { RACE_TARGETS } from "@wydolni/core/race-targets";
import { PUBLISHED_PLAN_SLUGS } from "@wydolni/core/plan-page";
import { contentSourcePath, editOnGithubUrl } from "./content-source";

const repoRoot = resolve(__dirname, "../../../..");
const guidesDir = join(repoRoot, "apps/web/src/app/(public)/poradniki");
const guideSlugs = readdirSync(guidesDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

describe("contentSourcePath", () => {
  it("maps every guide to an existing file that holds its texts", () => {
    expect(guideSlugs.length).toBeGreaterThan(10);
    for (const slug of guideSlugs) {
      const file = contentSourcePath(`/poradniki/${slug}`);
      expect(file, slug).not.toBeNull();
      expect(existsSync(join(repoRoot, file!)), `${slug} → ${file}`).toBe(true);
      const page = readFileSync(join(guidesDir, slug, "page.tsx"), "utf8");
      if (page.includes('t("recovery.')) expect(file).toContain("pl-recovery.ts");
      else if (page.includes('t("trailGuide.')) expect(file).toContain("pl-trailguide.ts");
      else expect(file, slug).toContain("pl-guides.ts");
    }
  });

  it("maps the glossary and its terms to glossary.ts, and unmapped sections to null", () => {
    expect(contentSourcePath("/slownik")).toBe("packages/core/src/glossary.ts");
    expect(contentSourcePath("/slownik/negative-split/")).toBe("packages/core/src/glossary.ts");
    for (const p of ["/", "/kalkulatory/tempo", "/poradniki/a/b", "/blog/x"]) expect(contentSourcePath(p), p).toBeNull();
    expect(existsSync(join(repoRoot, contentSourcePath("/slownik")!))).toBe(true);
  });

  it("maps plans, city pages and race pages to the file that holds their text", () => {
    expect(contentSourcePath("/plany/od-zera-do-5-km")).toBe("packages/ui-tokens/src/i18n/pl-plans.ts");
    expect(contentSourcePath("/plany/10-km")).toBe("packages/ui-tokens/src/i18n/pl-plany.ts");
    for (const slug of Object.keys(PLAN_VARIANT_BASE)) expect(contentSourcePath(`/plany/${slug}`), slug).toBe("packages/ui-tokens/src/i18n/pl-plan-variants.ts");
    for (const base of ["5-km", "10-km", "polmaraton", "maraton"]) expect(contentSourcePath(`/plany/${base}`), base).toBe("packages/ui-tokens/src/i18n/pl-plany.ts");
    expect(contentSourcePath("/bieganie/krakow")).toBe("content/miasta/krakow.json");
    expect(contentSourcePath("/starty/polmaraton-przyklad-2027")).toBe("content/starty/polmaraton-przyklad-2027.json");
    for (const p of ["/starty", "/starty/kalendarz", "/starty/noworoczne", "/bieganie", "/bieganie/a/b"]) expect(contentSourcePath(p), p).toBeNull();
  });

  it("every plan route and every city file resolves to an existing repo path", () => {
    const plansDir = join(repoRoot, "apps/web/src/app/(public)/plany");
    const staticPlans = readdirSync(plansDir, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "[slug]").map((d) => d.name);
    expect(staticPlans.length).toBeGreaterThanOrEqual(3);
    for (const slug of [...staticPlans, ...PUBLISHED_PLAN_SLUGS]) {
      const file = contentSourcePath(`/plany/${slug}`);
      expect(file, slug).not.toBeNull();
      expect(existsSync(join(repoRoot, file!)), `${slug} → ${file}`).toBe(true);
    }
    const cities = readdirSync(join(repoRoot, "content/miasta")).filter((n) => n.endsWith(".json")).map((n) => n.replace(/\.json$/, ""));
    expect(cities.length).toBeGreaterThanOrEqual(20);
    for (const slug of cities) expect(existsSync(join(repoRoot, contentSourcePath(`/bieganie/${slug}`)!)), slug).toBe(true);
  });

  it("maps every goal page and pace table to the calculator texts file, and leaves other routes unmapped", () => {
    expect(RACE_TARGETS.length).toBeGreaterThan(10);
    for (const t of RACE_TARGETS) {
      const file = contentSourcePath(`/tempo/${t.slug}`);
      expect(file, t.slug).toBe("packages/ui-tokens/src/i18n/pl-calc-content.ts");
      expect(existsSync(join(repoRoot, file!))).toBe(true);
    }
    for (const d of PACE_TABLE_DISTANCES) expect(contentSourcePath(`/tabela-tempa/${d.slug}`), d.slug).toBe("packages/ui-tokens/src/i18n/pl-calc-content.ts");
    for (const p of ["/tempo", "/tempo/nie-ma-takiego", "/tabela-tempa", "/tabela-tempa/ile-krokow", "/tempo/a/b"]) expect(contentSourcePath(p), p).toBeNull();
    expect(editOnGithubUrl("/tempo/maraton-4-15")).toContain("/edit/main/packages/ui-tokens/src/i18n/pl-calc-content.ts");
  });

  it("builds a GitHub edit URL only for the team repository", () => {
    expect(editOnGithubUrl("/slownik")).toBe("https://github.com/mrapp-pl/wydolni/edit/main/packages/core/src/glossary.ts");
    expect(editOnGithubUrl("/regulamin")).toBeNull();
  });
});
